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
    const source = new PassThrough();
    const stream = destroyWhenIdle(source, 1000);
    const onError = jest.fn();
    stream.on('error', onError);
    stream.on('data', () => undefined);

    jest.advanceTimersByTime(900);
    source.write('data: {}\n\n');
    await flush();
    jest.advanceTimersByTime(900);
    await flush();

    expect(onError).not.toHaveBeenCalled();
    source.end();
  });

  it('stops waiting once the stream ends', async () => {
    const source = new PassThrough();
    const stream = destroyWhenIdle(source, 1000);
    const onError = jest.fn();
    stream.on('error', onError);
    stream.on('data', () => undefined);
    source.end('data: {}\n\n');
    await flush();

    jest.advanceTimersByTime(5000);
    await flush();

    expect(onError).not.toHaveBeenCalled();
  });

  it('keeps what arrived before anyone read the stream', async () => {
    const source = new PassThrough();
    source.write('1');
    const stream = destroyWhenIdle(source, 1000);
    source.write('2');
    for (let tick = 0; tick < 5; tick++) await flush();
    source.end('3');

    let received = '';
    for await (const chunk of stream) received += String(chunk);

    expect(received).toBe('123');
  });

  it('destroys the source with it, and passes its error on', async () => {
    const stopped = new PassThrough();
    destroyWhenIdle(stopped, 1000)
      .on('error', () => undefined)
      .destroy();
    await flush();
    expect(stopped.destroyed).toBe(true);

    const failing = new PassThrough();
    const onError = jest.fn();
    destroyWhenIdle(failing, 1000).on('error', onError);
    failing.destroy(new Error('socket closed'));
    await flush();
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'socket closed' }),
    );
  });
});
