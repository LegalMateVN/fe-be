import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';

type NestExceptionResponse =
  | string
  | {
      data?: unknown;
      statusCode?: number;
      message?: string | string[];
      error?: string;
      key?: string;
      params?: Record<string, string | number>;
    };

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    this.logException(exception, request, statusCode);

    response.status(statusCode).json(this.buildResponse(exception, statusCode));
  }

  private buildResponse(
    exception: unknown,
    statusCode: number,
  ): ResponseData<null> {
    if (exception instanceof HttpException) {
      const exceptionResponse =
        exception.getResponse() as NestExceptionResponse;

      if (this.isResponseData(exceptionResponse)) {
        const responseData = exceptionResponse as ResponseData<null>;
        return new ResponseData<null>(
          responseData.data,
          responseData.statusCode,
          t(responseData.message),
          responseData.meta,
        );
      }

      return new ResponseData<null>(
        null,
        statusCode,
        this.getHttpExceptionMessage(exceptionResponse, statusCode),
      );
    }

    return new ResponseData<null>(
      null,
      statusCode,
      t(HttpMessage.INTERNAL_SERVER_ERROR),
    );
  }

  private logException(
    exception: unknown,
    request: Request,
    statusCode: number,
  ): void {
    const method = request.method;
    const url = request.originalUrl || request.url;

    if (statusCode >= 500) {
      this.logger.error(
        `${method} ${url} ${statusCode}`,
        exception instanceof Error ? exception.stack : undefined,
      );
      return;
    }

    this.logger.warn(`${method} ${url} ${statusCode}`);
  }

  private isResponseData(response: NestExceptionResponse): boolean {
    return (
      typeof response === 'object' &&
      response !== null &&
      'data' in response &&
      'statusCode' in response &&
      'message' in response
    );
  }

  private getHttpExceptionMessage(
    exceptionResponse: NestExceptionResponse,
    statusCode: number,
  ): string {
    // Multer rejects an oversized upload with its own English "File too
    // large" before any service code runs — replace it with a translated one.
    if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
      return t('common.payloadTooLarge');
    }

    if (typeof exceptionResponse === 'string') {
      return t(exceptionResponse);
    }

    if (exceptionResponse.key) {
      return t(exceptionResponse.key, exceptionResponse.params);
    }

    if (Array.isArray(exceptionResponse.message)) {
      return exceptionResponse.message.map((message) => t(message)).join(', ');
    }

    if (exceptionResponse.message) {
      return t(exceptionResponse.message);
    }

    return t(
      exceptionResponse.error ?? this.getDefaultMessage(statusCode),
    );
  }

  private getDefaultMessage(statusCode: number): HttpMessage {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return HttpMessage.BAD_REQUEST;
      case HttpStatus.UNAUTHORIZED:
        return HttpMessage.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return HttpMessage.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return HttpMessage.NOT_FOUND;
      case HttpStatus.CONFLICT:
        return HttpMessage.CONFLICT;
      default:
        return HttpMessage.INTERNAL_SERVER_ERROR;
    }
  }
}
