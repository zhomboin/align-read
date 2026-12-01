const assert = require('node:assert/strict');
const {config: aiConfig, host: aiHost, deepseek, minimax, minimaxGlobal} = require('./ai-check.cjs');
const {presets} = require('./ai-presets-check.cjs');

async function checkSettings({page, evaluate, until, manifest, request, local, grants, setPermission, setResponse}) {
  const resize = (width) => page('Emulation.setDeviceMetricsOverride', {width, height: 850, deviceScaleFactor: 1, mobile: false});
  const setScheme = (scheme) => page('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: scheme}]});
  const noOverflow = () => evaluate('document.documentElement.scrollWidth <= innerWidth');
  const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const nav = async (category) => {
    const link = `.settings-nav a[href="#${category}"]`;
    await click(link);
    await until(() => evaluate(`document.querySelector(${JSON.stringify(link)}).getAttribute('aria-current') === 'page'`));
  };
  const status = 'document.querySelector(".connection-status")';
  const providerForm = 'document.querySelector(".provider-layout form")';
  const testButton = `${providerForm}.querySelector('.test-connection')`;
  const statusIncludes = (text) => evaluate(`${status}?.textContent.includes(${JSON.stringify(text)})`);
  const formFeedbackIncludes = (text) => evaluate(`${providerForm}.querySelector('.feedback')?.textContent.includes(${JSON.stringify(text)})`);
  const editProvider = (id) => click(`.provider-list [data-provider="${id}"]`);
  const currentProvider = (name) => evaluate(`document.querySelector('.provider-current')?.textContent.includes(${JSON.stringify(name)})`);
  const badgeText = (id) => evaluate(`document.querySelector('.provider-list [data-provider="${id}"] .provider-badge')?.textContent`);

  await request({type: 'reset'});
  delete local.providerSettings.pdfLookAhead;
  assert.equal((await request({ type: 'settings' })).value.pdfLookAhead, 2);
  local.providerSettings.pdfLookAhead = -3;
  assert.equal((await request({ type: 'settings' })).value.pdfLookAhead, 2);

  await setScheme('light');
  await resize(220);
  await page('Page.navigate', {url: 'http://alignread.test/popup.html'});
  await until(() => evaluate('document.querySelector(".open-settings")?.textContent === "设置"'));
  assert.equal(await evaluate('document.body.getBoundingClientRect().width'), 420);
  await resize(420);
  assert(await noOverflow());
  assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('body, .language-fields select'),
    (element) => getComputedStyle(element).backgroundColor)`), Array(3).fill('rgb(255, 255, 255)'));
  assert(await evaluate(`document.querySelector('.open-settings').getBoundingClientRect().height < 42`));
  assert(await evaluate(`Array.from(document.querySelectorAll('.language-fields select'), (select) => select.offsetWidth)
    .every((width) => width >= 175)`));

  // Verify dark mode tokens apply cleanly in Popup
  await setScheme('dark');
  assert.notEqual(await evaluate('getComputedStyle(document.body).backgroundColor'), 'rgb(255, 255, 255)');
  await setScheme('light');

  await click('.open-settings');
  assert.equal(await evaluate('openedOptions'), 1);

  await resize(1200);
  await page('Page.navigate', {url: 'http://alignread.test/options.html'});
  await until(() => evaluate(`document.querySelector('header small')?.textContent.includes(${JSON.stringify(manifest.version)})`));
  await until(() => evaluate('document.querySelector(".provider-list button")?.disabled === false'));
  assert(await noOverflow());
  assert.equal(await evaluate('document.querySelectorAll(".provider-list [data-provider]").length'), 12);
  assert(await evaluate('!!document.querySelector(".setup-stepper")'));
  assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('.panel, input[type=password]'),
    (element) => getComputedStyle(element).backgroundColor)`), Array(2).fill('rgb(255, 255, 255)'));
  assert(await statusIncludes('未保存密钥'));
  assert(await evaluate('document.querySelector(".set-current-provider").disabled'));

  // Test connection button gives actionable reason instead of being silently disabled
  await evaluate(`${testButton}.click()`);
  await until(() => formFeedbackIncludes('请先填写密钥'));

  await editProvider('youdao');
  assert.equal(await badgeText('youdao'), '未配置');
  assert(await statusIncludes('未保存密钥'));
  assert(await currentProvider('Google Cloud'));
  assert.equal(local.providerSettings.provider, 'google');
  await evaluate(`fill(${providerForm}.querySelector('input[type=text]'), 'ui-test-789012')`);
  await evaluate(`fill(${providerForm}.querySelector('input[type=password]'), 'ui-secret')`);
  await evaluate(`${testButton}.click()`);
  await until(() => formFeedbackIncludes('未保存的修改'));
  await editProvider('google');
  assert.equal(await evaluate(`${providerForm}.querySelector('input[type=password]').value`), '');
  await editProvider('youdao');
  assert.equal(await evaluate(`${providerForm}.querySelector('input[type=password]').value`), 'ui-secret');
  await evaluate(`${providerForm}.querySelector('input[type=checkbox]').click()`);
  await evaluate(`${providerForm}.querySelector('button[type=submit]').click()`);
  await until(() => statusIncludes('尾号 9012'));
  assert(await statusIncludes('待授予浏览器域名访问权限'));
  assert.equal(await badgeText('youdao'), '待授权');
  assert.equal(await evaluate(`${providerForm}.querySelector('input[type=password]').value`), '');
  assert.equal(local.providerSettings.youdao.appSecret, 'ui-secret');

  // Clicking Test Connection requests missing host permission directly and runs test
  setPermission(true);
  await evaluate(`${testButton}.click()`);
  await until(() => statusIncludes('连接测试通过'));
  assert.equal(await badgeText('youdao'), '可用');
  assert.equal(await evaluate('document.querySelector(".setup-stepper")'), null);
  assert(await evaluate(`${status}.querySelector('time').dateTime !== ''`));
  await page('Page.reload');
  await until(() => evaluate('document.querySelector(".provider-list button")?.disabled === false'));
  assert.equal(await evaluate('document.querySelector(".provider-list [aria-selected=true]").dataset.provider'), 'google');
  await editProvider('youdao');
  await until(() => statusIncludes('连接测试通过'));
  assert.equal(local.providerSettings.provider, 'google');
  await click('.set-current-provider');
  await until(() => currentProvider('有道智云'));
  assert.equal(await badgeText('youdao'), '当前使用');
  assert.equal(local.providerSettings.provider, 'youdao');
  assert(await evaluate('document.querySelector(".set-current-provider").disabled'));

  setResponse('auth');
  await evaluate(`${testButton}.click()`);
  await until(() => statusIncludes('翻译服务拒绝了请求'));
  assert.equal(await evaluate(`${status}.dataset.tone`), 'error');
  await page('Page.reload');
  await until(() => statusIncludes('翻译服务拒绝了请求'));
  assert(!(await evaluate('document.body.textContent.includes("ui-secret")')));

  await resize(320);
  assert(await noOverflow());
  await nav('pdf');
  const editCount = (value) => evaluate(`fill(document.querySelector('#pdf-look-ahead'), ${JSON.stringify(value)})`);
  assert.equal(await evaluate('document.querySelector("#pdf-look-ahead").value'), '2');
  for (const invalid of ['', '-1', '1.5']) {
    await editCount(invalid);
    assert.equal(await evaluate('document.querySelector("#pdf-look-ahead").checkValidity()'), false);
  }
  await editCount('0');
  await click('button[type=submit]');
  await until(() => local.providerSettings.pdfLookAhead === 0);
  await page('Page.reload');
  await until(() => evaluate('document.querySelector("#pdf-look-ahead")?.value === "0"'));
  await editCount('7');
  await click('button[type=submit]');
  await until(() => local.providerSettings.pdfLookAhead === 7);
  await until(() => evaluate('!document.querySelector("#pdf-range").disabled'));
  await evaluate(`fill(document.querySelector('#pdf-range'), 'all', 'change')`);
  await until(() => local.providerSettings.pdfLookAhead === 'all');
  await page('Page.reload');
  await until(() => evaluate('document.querySelector("#pdf-range")?.value === "all"'));
  assert.equal(await evaluate('document.querySelector("#pdf-look-ahead")'), null);
  assert(await noOverflow());
  for (const invalid of [-1, 1.5, '5', null]) {
    assert.equal((await request({ type: 'save-pdf-range', pdfLookAhead: invalid })).ok, false);
  }
  assert.equal((await request({ type: 'settings' })).value.pdfLookAhead, 'all');

  await nav('shortcuts');
  const recordShortcut = '.shortcut-panel button[aria-pressed]';
  const shortcutKey = (key, code, modifiers = 0, type = 'keyDown') =>
    page('Input.dispatchKeyEvent', { type, key, code, modifiers });
  await click(recordShortcut);
  await until(() => evaluate('document.querySelector(".shortcut-panel button").getAttribute("aria-pressed") === "true"'));
  await shortcutKey('Alt', 'AltLeft', 1);
  await shortcutKey('k', 'KeyK', 1);
  await shortcutKey('k', 'KeyK', 1, 'keyUp');
  await shortcutKey('Alt', 'AltLeft', 0, 'keyUp');
  await until(() => local.providerSettings.paragraphShortcut === 'Alt+K');
  await page('Page.reload');
  await until(() => evaluate('document.querySelector(".shortcut-panel kbd")?.textContent === "Alt+K"'));
  await evaluate('document.querySelector(".shortcut-panel button").focus()');
  await click(recordShortcut);
  await shortcutKey('Escape', 'Escape');
  await shortcutKey('Escape', 'Escape', 0, 'keyUp');
  assert.equal(local.providerSettings.paragraphShortcut, 'Alt+K');
  await click('.shortcut-panel button:last-of-type');
  await until(() => local.providerSettings.paragraphShortcut === 'Ctrl');
  assert(await noOverflow());

  await nav('reading');
  const commentFlags = () => [...document.querySelectorAll('label')].filter((label) => label.textContent.includes('翻译代码注释')).map((label) => label.querySelector('input'));
  assert.deepEqual(await evaluate('(' + commentFlags + ')().map(input => input.checked)'), [false, false]);
  await evaluate('(' + commentFlags + ')()[0].click()');
  await until(() => local.providerSettings.dualComments === true);
  const range = () => evaluate('document.querySelector(".translation-range-field input[type=radio]:checked").value');
  assert.equal(await range(), 'visible');
  await click('.translation-range-field label:has(input[value=main])');
  await until(() => local.providerSettings.range === 'main');
  assert.equal(await range(), 'main');
  await evaluate(`fill(document.querySelector('.language-fields label:nth-child(2) select'), 'ja', 'change')`);
  await until(() => local.providerSettings.target === 'ja');
  await evaluate('document.querySelector("#original-width").focus()');
  await page('Input.dispatchKeyEvent', {type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39});
  await page('Input.dispatchKeyEvent', {type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39});
  await until(() => local.providerSettings.ratio === .51);
  assert.equal(await evaluate('document.querySelector("#original-width").getAttribute("aria-valuetext")'), '51%');
  assert(await noOverflow());

  await nav('sites');
  // Invalid domain format is rejected with an error alert
  await evaluate(`fill(document.querySelector('#disabled-sites'), 'https://invalid.example.test/path')`);
  await click('button[type=submit]');
  await until(() => evaluate('document.querySelector("footer [role=alert]")?.textContent.includes("无效域名")'));
  assert.deepEqual(local.providerSettings.disabledSites, []);

  await evaluate(`fill(document.querySelector('#disabled-sites'), 'example.test')`);
  await click('.cache-panel input');
  await until(() => local.providerSettings.cache === false);
  await click('button[type=submit]');
  await until(() => evaluate('document.querySelector("footer [role=status]")?.textContent.includes("已保存")'));
  assert.deepEqual(local.providerSettings.disabledSites, ['example.test']);
  assert.equal(local.providerSettings.target, 'ja');
  assert.equal(local.providerSettings.range, 'main');
  assert.equal(local.providerSettings.ratio, .51);
  assert.equal(local.providerSettings.pdfLookAhead, 'all');
  assert(await noOverflow());

  // Styled ConfirmDialog for global reset: cancel preserves settings, confirm resets
  await click('.reset');
  await until(() => evaluate('document.querySelector(".confirm-dialog")?.open === true'));
  await click('.confirm-dialog .actions button:first-child');
  await until(() => evaluate('document.querySelector(".confirm-dialog")?.open === false'));
  assert.equal(local.providerSettings.target, 'ja');
  await click('.reset');
  await until(() => evaluate('document.querySelector(".confirm-dialog")?.open === true'));
  await click('.confirm-dialog .danger-solid');
  await until(() => evaluate('document.querySelector(".global-feedback")?.textContent.includes("已恢复默认设置")'));
  assert.equal(local.providerSettings.pdfLookAhead, 2);
  assert.equal(await evaluate('document.querySelector("#disabled-sites").value'), '');
  assert.equal(local.providerSettings.target, 'zh-CN');
  assert.equal(local.providerSettings.range, 'visible');
  assert.equal(local.providerSettings.youdao, null);
  setResponse('success');

  await resize(1200);
  await nav('translation');
  await editProvider('ai');
  // Verify input[type="url"] has unified border-radius & height matching text/password inputs
  assert.deepEqual(await evaluate(`Array.from(${providerForm}.querySelectorAll('input[type=url], input[type=text], input[type=password]'),
    (el) => getComputedStyle(el).borderRadius)`), ['10px', '10px', '10px']);
  await evaluate(`fill(${providerForm}.querySelector('[name=endpoint]'), ${JSON.stringify(aiConfig.endpoint)})`);
  await evaluate(`fill(${providerForm}.querySelector('[name=model]'), ${JSON.stringify(aiConfig.model)})`);
  await evaluate(`fill(${providerForm}.querySelector('input[type=password]'), ${JSON.stringify(aiConfig.apiKey)})`);
  await evaluate(`${providerForm}.querySelector('input[type=checkbox]').click()`);
  await evaluate(`${providerForm}.querySelector('button[type=submit]').click()`);
  await until(() => statusIncludes('已就绪可用'));
  assert.deepEqual([...grants], [aiHost]);
  assert(await noOverflow());
  await evaluate(`${testButton}.click()`);
  await until(() => statusIncludes('连接测试通过'));
  assert(await currentProvider('Google Cloud'));
  await click('.set-current-provider');
  await until(() => currentProvider('AI 翻译'));
  assert.equal(local.providerSettings.provider, 'ai');
  await page('Page.reload');
  await until(() => statusIncludes('连接测试通过'));
  assert.equal(await evaluate(`${providerForm}.querySelector('[name=endpoint]').value`), aiConfig.endpoint);
  assert.equal(await evaluate(`${providerForm}.querySelector('input[type=password]').value`), '');

  // Clearing provider credentials uses ConfirmDialog too
  await click('.provider-layout form button.destructive');
  await until(() => evaluate('document.querySelector(".confirm-dialog")?.open === true'));
  await click('.confirm-dialog .danger-solid');
  await until(() => statusIncludes('未保存密钥'));
  assert(!grants.has(aiHost));

  await editProvider('deepseek');
  assert(await evaluate(`${providerForm}.querySelector('[name=endpoint]').readOnly`));
  assert.notEqual(
    await evaluate(`getComputedStyle(${providerForm}.querySelector('[name=endpoint]')).backgroundColor`),
    await evaluate(`getComputedStyle(${providerForm}.querySelector('input[type=password]')).backgroundColor`),
  );
  assert.equal(await evaluate(`${providerForm}.querySelector('[name=endpoint]').value`), deepseek.endpoint);
  assert.equal(await evaluate(`${providerForm}.querySelector('[name=model]').value`), deepseek.model);
  await evaluate(`fill(${providerForm}.querySelector('input[type=password]'), ${JSON.stringify(deepseek.apiKey)})`);
  await evaluate(`${providerForm}.querySelector('input[type=checkbox]').click()`);
  await evaluate(`${providerForm}.querySelector('button[type=submit]').click()`);
  await until(() => statusIncludes('已就绪可用'));
  await editProvider('minimax');
  assert.equal(await evaluate(`${providerForm}.querySelector('[name=endpoint]').value`), minimax.endpoint);
  assert.equal(await evaluate(`${providerForm}.querySelector('[name=model]').value`), minimax.model);
  await evaluate(`fill(${providerForm}.querySelector('input[type=password]'), ${JSON.stringify(minimax.apiKey)})`);
  await evaluate(`${providerForm}.querySelector('input[type=checkbox]').click()`);
  await evaluate(`fill(${providerForm}.querySelector('[name=endpoint]'), ${JSON.stringify(minimaxGlobal)}, 'change')`);
  assert.equal(await evaluate(`${providerForm}.querySelector('input[type=password]').value`), '');
  assert.equal(await evaluate(`${providerForm}.querySelector('input[type=checkbox]').checked`), false);
  await evaluate(`fill(${providerForm}.querySelector('input[type=password]'), ${JSON.stringify(minimax.apiKey)})`);
  await evaluate(`${providerForm}.querySelector('input[type=checkbox]').click()`);
  await evaluate(`${providerForm}.querySelector('button[type=submit]').click()`);
  await until(() => statusIncludes('已就绪可用'));
  assert.deepEqual([...grants], ['https://api.deepseek.com/*', 'https://api.minimax.io/*']);
  for (const [provider, [endpoint, model]] of Object.entries(presets)) {
    await editProvider(provider);
    assert(await evaluate(`${providerForm}.querySelector('[name=endpoint]').readOnly`));
    assert.equal(await evaluate(`${providerForm}.querySelector('[name=endpoint]').value`), endpoint);
    assert.equal(await evaluate(`${providerForm}.querySelector('[name=model]').value`), model);
    assert.equal(await evaluate(`${providerForm}.querySelector('input[type=password]').value`), '');
  }
  await editProvider('doubao');
  await evaluate(`fill(${providerForm}.querySelector('[name=model]'), 'ep-example')`);
  await evaluate(`fill(${providerForm}.querySelector('input[type=password]'), 'sample-doubao-ui-key')`);
  await evaluate(`${providerForm}.querySelector('input[type=checkbox]').click()`);
  await evaluate(`${providerForm}.querySelector('button[type=submit]').click()`);
  await until(() => statusIncludes('已就绪可用'));
  assert(grants.has(new URL(presets.doubao[0]).origin + '/*'));
  assert.equal(local.providerSettings.aiServices.doubao.model, 'ep-example');
  await evaluate(`${testButton}.click()`);
  await until(() => statusIncludes('连接测试通过'));
  await click('.set-current-provider');
  await until(() => currentProvider('豆包'));
  assert.equal(local.providerSettings.provider, 'doubao');
  assert(await noOverflow());
  await request({type: 'reset'});
  console.log('Built settings passed popup entry, dark mode, provider list & badges, confirm dialog, instant saves, validation, and reset.');
}

module.exports = {checkSettings};
