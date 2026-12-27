import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { EventNotSetAsideError } from '../event-sourcing/event-not-set-aside.error';

@Catch(EventNotSetAsideError)
export class EventNotSetAsideFilter implements ExceptionFilter {
  catch(error: EventNotSetAsideError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(HttpStatus.NOT_FOUND).json({
      statusCode: HttpStatus.NOT_FOUND,
      message: `${error.name} - ${error.message}`,
    });
  }
}
