import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApiTestApp, fixedClock } from '../testing/api-test-app';
import { Subscriptions } from '../event-sourcing/subscriptions';

const schedule = {
  scheduleId: 'schedule-1',
  startDate: '2026-07-15',
  market: {
    id: 'market-1',
    name: 'Marché de Belleville',
    streetAddress: 'Boulevard de Belleville',
    codePostal: '75011',
    town: 'Paris',
    pitch: 'B12',
  },
  days: [{ day: 'TUE', startTime: '07:00', endTime: '14:30' }],
  frequency: { weeks: 1 },
};

const { id: marketId, ...marketDisplay } = schedule.market;

const scheduleView = {
  scheduleId: schedule.scheduleId,
  marketId,
  market: marketDisplay,
  startDate: schedule.startDate,
  days: schedule.days,
  frequency: schedule.frequency,
};

describe('Managing market schedules over HTTP', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
  });

  afterEach(async () => {
    await app.close();
  });

  function post(body: object) {
    return request(app.getHttpServer())
      .post('/market-schedules')
      .set('Authorization', 'Bearer any-token')
      .send(body);
  }

  function list() {
    return request(app.getHttpServer())
      .get('/market-schedules')
      .set('Authorization', 'Bearer any-token');
  }

  function cancel(scheduleId: string) {
    return request(app.getHttpServer())
      .delete(`/market-schedules/${scheduleId}`)
      .set('Authorization', 'Bearer any-token');
  }

  function declareAbsence(scheduleId: string, body: object) {
    return request(app.getHttpServer())
      .post(`/market-schedules/${scheduleId}/absences`)
      .set('Authorization', 'Bearer any-token')
      .send(body);
  }

  // Schedule behaviour, observed through the market-days read: absences and amendments
  // are only visible once the schedule is expanded into days.
  function upcoming() {
    return request(app.getHttpServer())
      .get('/market-days/upcoming')
      .set('Authorization', 'Bearer any-token');
  }

  function amend(scheduleId: string, body: object) {
    return request(app.getHttpServer())
      .put(`/market-schedules/${scheduleId}`)
      .set('Authorization', 'Bearer any-token')
      .send(body);
  }

  const amendment = (overrides: object = {}) => ({
    startDate: schedule.startDate,
    market: schedule.market,
    days: [{ day: 'TUE', startTime: '07:00', endTime: '16:00' }],
    frequency: { weeks: 1 },
    ...overrides,
  });

  it('registers a market schedule for the authenticated vendor', async () => {
    await post(schedule).expect(201);
  });

  it('rejects a market with an empty name as a bad request', async () => {
    await post({ ...schedule, market: { ...schedule.market, name: '' } }).expect(400);
  });

  it('rejects a malformed code postal as a bad request', async () => {
    await post({ ...schedule, market: { ...schedule.market, codePostal: '750' } }).expect(400);
  });

  it('rejects hours not written HH:mm as a bad request', async () => {
    await post({ ...schedule, days: [{ day: 'SAT', startTime: '8h' }] }).expect(400);
  });

  it('lists a registered schedule back for the authenticated vendor', async () => {
    await post(schedule).expect(201);
    await app.get(Subscriptions).drain();

    const response = await list().expect(200);

    expect(response.body).toEqual({ schedules: [scheduleView] });
  });

  it('returns no schedules for a vendor with none', async () => {
    const response = await list().expect(200);

    expect(response.body).toEqual({ schedules: [] });
  });

  it('cancels a registered schedule for the authenticated vendor', async () => {
    await post(schedule).expect(201);

    await cancel(schedule.scheduleId).expect(200);
  });

  it('rejects cancelling an unknown schedule as a bad request', async () => {
    await cancel('never-registered').expect(400);
  });

  it('declares an absence range for a registered schedule', async () => {
    await post(schedule).expect(201);

    await declareAbsence(schedule.scheduleId, { from: '2026-07-21', to: '2026-07-28' }).expect(201);
  });

  it('rejects an absence range whose end is before its start as a bad request', async () => {
    await post(schedule).expect(201);

    await declareAbsence(schedule.scheduleId, { from: '2026-07-28', to: '2026-07-21' }).expect(400);
  });

  it('marks an occurrence absent after an absence is declared over it', async () => {
    await post(schedule).expect(201);
    await declareAbsence(schedule.scheduleId, { from: '2026-07-27', to: '2026-07-29' }).expect(201);
    await app.get(Subscriptions).drain();

    const response = await upcoming().expect(200);

    const absent = response.body.marketDays.filter((day: { absent: boolean }) => day.absent);
    expect(absent.map((day: { date: string }) => day.date)).toEqual(['2026-07-28']);
  });

  it('amends a registered schedule for the authenticated vendor', async () => {
    await post(schedule).expect(201);

    await amend(schedule.scheduleId, amendment({ days: [{ day: 'WED', startTime: '09:00', endTime: '13:00' }], frequency: { weeks: 2 } })).expect(200);
    await app.get(Subscriptions).drain();

    const response = await list().expect(200);
    expect(response.body.schedules[0].days).toEqual([{ day: 'WED', startTime: '09:00', endTime: '13:00' }]);
    expect(response.body.schedules[0].frequency).toEqual({ weeks: 2 });
  });

  it('rejects amending an unknown schedule as a bad request', async () => {
    await amend('never-registered', amendment()).expect(400);
  });

  it('preserves declared absences across an amend', async () => {
    await post(schedule).expect(201);
    await declareAbsence(schedule.scheduleId, { from: '2026-07-27', to: '2026-07-29' }).expect(201);
    await amend(schedule.scheduleId, amendment()).expect(200);
    await app.get(Subscriptions).drain();

    const response = await upcoming().expect(200);
    const absent = response.body.marketDays.filter((day: { absent: boolean }) => day.absent);
    expect(absent.map((day: { date: string }) => day.date)).toEqual(['2026-07-28']);
  });
});
