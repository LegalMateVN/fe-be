import { PassThrough } from 'stream';
import { destroyWhenIdle } from './stream-idle-timeout';

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('destroyWhenIdle', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }),
  );
  afterEach(() => jest.useRealTimers());

  it('fails a stream that sends nothing for the idle time', async () => {
    const stream = destroyWhenIdle(new PassThrough(), 1000);
    const onError = jest.fn();
    stream.on('error', onError);

    jest.advanceTimersByTime(1000);
    await flush();

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'AI stream sent nothing for 1 s' }),
    );
  });

  it('restarts the wait on every chunk', async () => {
    const stream = destroyWhenIdle(new PassThrough(), 1000);
    const onError = jest.fn();
    stream.on('error', onError);
    stream.on('data', () => undefined);

    jest.advanceTimersByTime(900);
    stream.write('data: {}\n\n');
    await flush();
    jest.advanceTimersByTime(900);
    await flush();

    expect(onError).not.toHaveBeenCalled();
    stream.end();
  });

  it('stops waiting once the stream ends', async () => {
    const stream = destroyWhenIdle(new PassThrough(), 1000);
    const onError = jest.fn();
    stream.on('error', onError);
    stream.on('data', () => undefined);
    stream.end('data: {}\n\n');
    await flush();

    jest.advanceTimersByTime(5000);
    await flush();

    expect(onError).not.toHaveBeenCalled();
  });
});
