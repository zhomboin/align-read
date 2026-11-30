const assert = require('node:assert/strict');

async function checkConstrainedLayout({ evaluate, until, replaceFixture, startLayout, readerState }) {
  const pageLayout = () => evaluate(`({
    gutter: getComputedStyle(document.documentElement).scrollbarGutter,
    article: document.querySelector('main').getBoundingClientRect().toJSON(),
    grid: getComputedStyle(document.querySelector('.guide')).gridTemplateColumns,
    exampleWidth: document.querySelector('.example').clientWidth,
  })`);

  for (const [gutter, range] of [['stable', 'visible'], ['stable both-edges', 'main']]) {
    await replaceFixture(`
      <style>
        html { scrollbar-gutter: ${gutter}; overflow-x: clip; }
        body { margin: 0; }
        main { min-height: 160vh; }
        .guide { display: grid; grid-template-columns: minmax(0, 1fr) 600px; }
        .example { overflow: clip; }
        .drawer { display: grid; grid-template-columns: 0 minmax(0, 1fr); }
        .drawer > div { overflow: hidden; }
      </style>
      <main>
        <h1>Design prompts</h1>
        <div class="guide">
          <div class="example"><p>Compare the examples.</p><pre>Example prompt</pre></div>
          <aside>Reference notes</aside>
        </div>
        <div class="drawer"><div><p>Closed drawer</p></div><div>Menu</div></div>
      </main>
    `);
    const original = await pageLayout();
    assert.equal(original.gutter, gutter);
    assert((await startLayout('scrollbar-' + range, range, 0.4)).ok);
    await until(async () => {
      const state = await readerState();
      assert(!state?.error, JSON.stringify(state));
      return state?.status === 'ready';
    });
    await evaluate('document.querySelector(".example p").textContent = "Revised example."');
    await until(() => evaluate('pane.textContent.includes("译 Revised example.")'));
    assert(await evaluate('document.querySelector(".example").clientWidth > 160'));
    assert.equal(await evaluate('pane.querySelector("pre")?.textContent'), 'Example prompt');
    assert.equal(await evaluate('document.querySelector(".drawer > div").clientWidth'), 0);
    assert.equal(await evaluate('pane.textContent.includes("Closed drawer")'), false);
    const geometry = await evaluate(`{
      const source = document.body.getBoundingClientRect();
      const target = pane.host.getBoundingClientRect();
      ({
        left: source.left,
        divider: source.right,
        targetStart: target.left,
        right: target.right,
        width: innerWidth,
        translated: pane.querySelector('article h1')?.textContent,
      });
    }`);
    assert.equal(geometry.translated, '译 Design prompts');
    assert.equal(geometry.left, 0);
    assert.equal(geometry.divider, Math.round(geometry.width * 0.4));
    assert.equal(geometry.targetStart, geometry.divider);
    assert.equal(geometry.right, geometry.width);
    await evaluate(`{
      const divider = pane.querySelector('[role=separator]');
      for (let step = 0; step < 15; step++) {
        divider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      }
    }`);
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".guide")).display'), 'grid');
    assert(await evaluate('document.querySelector(".example").clientWidth > 160'));
    await evaluate('readerCommand({type:"reader:stop"})');
    assert.deepEqual(await pageLayout(), original);
  }
}

module.exports = { checkConstrainedLayout };
