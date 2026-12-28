import { Catch, HttpException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';

const parserStatuses = [400, 413, 415];

@Catch()
export class AuthErrorsFilter extends BaseExceptionFilter {
  constructor(private readonly adapterHost: HttpAdapterHost) {
    super(adapterHost.httpAdapter);
  }

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const { method, path } = http.getRequest<{ method: string; path: string }>();
    const login = method === 'POST' && /^\/auth\/login\/?$/i.test(path);
    const logout = method === 'POST' && /^\/auth\/logout\/?$/i.test(path);
    const me = (method === 'GET' || method === 'HEAD') && /^\/auth\/me\/?$/i.test(path);
    if (!login && !logout && !me) {
      super.catch(error, host);
      return;
    }

    // Body-parser errors and guards can run before controller headers are set.
    const response = http.getResponse();
    const adapter = this.adapterHost.httpAdapter;
    adapter.setHeader(response, 'Cache-Control', 'no-store');
    const sourceStatus = error instanceof HttpException ? error.getStatus()
      : error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number'
        && parserStatuses.includes(error.statusCode) ? error.statusCode : 500;
    const messages: Record<number, string> = {
      400: login ? 'Invalid login input' : 'Bad Request',
      401: login ? 'Invalid credentials' : 'Invalid session',
      413: 'Payload Too Large',
      415: 'Unsupported Media Type',
      429: 'Too Many Requests',
      503: 'Service Unavailable',
    };
    const statusCode = Object.hasOwn(messages, sourceStatus) ? sourceStatus : 500;
    if (statusCode === 401 && !login) adapter.setHeader(response, 'WWW-Authenticate', 'Bearer');
    const message = messages[statusCode] ?? 'Internal Server Error';
    super.catch(new HttpException({ statusCode, message }, statusCode), host);
  }
}
