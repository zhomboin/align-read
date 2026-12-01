const assert = require('node:assert/strict');

function installDelayedReply() {
  const send = chrome.runtime.sendMessage;
  const schedule = window.setTimeout;
  const clear = window.clearTimeout;
  const timers = new Map();
  const batches = [];
  const cancelled = [];
  const acknowledgments = new Map();
  window.setTimeout = (callback, delay, ...args) => {
    const id = schedule(callback, delay, ...args);
    if (delay === 30_000) timers.set(id, callback);
    return id;
  };
  window.clearTimeout = (id) => {
    timers.delete(id);
    clear(id);
  };
  chrome.runtime.sendMessage = message => {
    if (message.type === 'cancel') {
      cancelled.push(message.batchId);
      return new Promise(resolve => acknowledgments.set(message.batchId, resolve));
    }
    if (message.type !== 'batch') return send(message);
    return new Promise(resolve => batches.push({
      id: message.batchId,
      texts: message.items.map(item => item.text),
      finish: prefix => resolve({
        ok: true, value: {
          id: message.batchId, items: message.items.map(item => ({ id: item.id, text: prefix + item.text })),
        }
      }),
    }));
  };
  globalThis.delayed = {
    batches, cancelled, acknowledgments,
    timer: () => [...timers.keys()],
    expire() {
      if (timers.size !== 1) throw Error('Expected one deadline for the active batch');
      const [[id, callback]] = timers;
      window.clearTimeout(id);
      callback();
    },
    restore() {
      for (const id of timers.keys()) clear(id);
      window.setTimeout = schedule;
      window.clearTimeout = clear;
      chrome.runtime.sendMessage = send;
      delete globalThis.delayed;
    },
  };
}

async function checkReaderTimeout({ evaluate, until, replaceFixture, startLayout, readerState }) {
  await replaceFixture('<main><p>Completed text</p></main>');
  assert((await startLayout('timeout-test', 'main')).ok);
  await until(async () => (await readerState())?.status === 'ready');
  await evaluate('(' + installDelayedReply + ')()');
  try {
    await evaluate('document.querySelector("main").insertAdjacentHTML("beforeend","<p>Pending text</p>")');
    const id = await until(() => evaluate('delayed.batches[0]?.id'));
    await evaluate(`{
      const pending = document.querySelector('main p:last-child');
      pending.replaceWith(pending.cloneNode(true), pending.cloneNode(true));
    }`);
    await until(async () => (await readerState()).total === 3);
    await evaluate('document.querySelector("main p:last-child").remove()');
    await until(async () => (await readerState()).total === 2);
    assert.deepEqual(await evaluate('delayed.cancelled'), []);
    assert.equal(await evaluate('delayed.batches.length'), 1);
    const progress = (sessionId, batchId) => evaluate('readerCommand(' + JSON.stringify({
      type: 'reader:batch-progress', sessionId, batchId,
    }) + ')');
    const initialTimer = await evaluate('delayed.timer()');
    assert.equal(initialTimer.length, 1);
    await progress('other-session', id);
    await progress('timeout-test', 'retired-batch');
    assert.deepEqual(await evaluate('delayed.timer()'), initialTimer);
    await progress('timeout-test', id);
    const extended = await evaluate('delayed.timer()');
    assert.equal(extended.length, 1);
    assert.notDeepEqual(extended, initialTimer);

    await evaluate('delayed.expire()');
    const failed = await readerState();
    assert.equal(failed.error, 'timeout');
    assert.equal(failed.status, 'error');
    assert.equal(failed.done, 1);
    assert.equal(failed.failed, 1);
    assert.deepEqual(await evaluate('delayed.cancelled'), [id]);
    assert(await evaluate('pane.textContent.includes("重试失败项") && pane.textContent.includes("译 Completed text")'));

    await evaluate('readerCommand({type:"reader:retry"})');
    await until(() => evaluate('delayed.batches.length === 2'));
    await evaluate('delayed.batches[0].finish("过期 ")');
    assert.equal((await readerState()).done, 1);
    await evaluate('delayed.batches[1].finish("译 ")');
    await until(async () => (await readerState()).status === 'ready');
    assert.deepEqual(await evaluate('delayed.batches.map(batch => batch.texts)'), [['Pending text'], ['Pending text']]);
    assert(await evaluate('pane.textContent.includes("译 Pending text") && !pane.textContent.includes("过期")'));
    assert.deepEqual(await evaluate('delayed.timer()'), []);

    await evaluate('document.querySelector("main p").textContent = "Another request"');
    await until(() => evaluate('delayed.batches.length === 3'));
    await evaluate('document.querySelector("main p").textContent = "New text while cancellation is pending"');
    await until(() => evaluate('delayed.cancelled.includes(delayed.batches[2].id)'));
    const previousDeadline = await evaluate('delayed.timer()');
    assert.equal(previousDeadline.length, 1);
    await evaluate('delayed.acknowledgments.get(delayed.batches[2].id)()');
    await until(() => evaluate('delayed.batches.length === 4'));
    const nextDeadline = await evaluate('delayed.timer()');
    assert.equal(nextDeadline.length, 1);
    assert.deepEqual(nextDeadline, previousDeadline);
    await evaluate('document.querySelector("main p").textContent = "Unacknowledged cancellation"');
    await until(() => evaluate('delayed.cancelled.includes(delayed.batches[3].id)'));
    await evaluate('delayed.expire()');
    assert.equal((await readerState()).error, 'timeout');
    await evaluate('[...pane.querySelectorAll("button")].find(button => button.textContent === "重试失败项").click()');
    await until(() => evaluate('delayed.batches.length === 5'));
    await evaluate('readerCommand({type:"reader:stop"})');
    assert.deepEqual(await evaluate('delayed.timer()'), []);
    await evaluate('delayed.batches[4].finish("过期 ")');
    assert.equal(await readerState(), null);
  } finally {
    await evaluate('readerCommand({type:"reader:stop"})');
    await evaluate('delayed.restore()');
  }
}

module.exports = { checkReaderTimeout };
