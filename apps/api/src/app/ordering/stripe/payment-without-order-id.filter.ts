import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import { Response } from 'express';
import { PaymentWithoutOrderIdError } from './payment-without-order-id.error';

const tracer = trace.getTracer('stripe');

@Catch(PaymentWithoutOrderIdError)
export class PaymentWithoutOrderIdFilter implements ExceptionFilter {
  catch({ paymentId }: PaymentWithoutOrderIdError, host: ArgumentsHost): void {
    tracer.startSpan('payment without order', { attributes: { 'payment.id': paymentId.value(), 'exception.slug': 'payment-without-order' } }).end();
    host.switchToHttp().getResponse<Response>().status(HttpStatus.OK).send();
  }
}
