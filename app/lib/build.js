// Which build of a page this is: the name of its own script, which changes with anything in it. The relay says which one it
// serves now, so a page left open through an update can say that there is a newer one. Null in development.

const NAME = /\/assets\/((?:main|staff)-[\w-]+\.js)$/;

export const buildHere = () => {
  const own = globalThis.document?.querySelector('script[type="module"][src]')?.src;
  return own ? NAME.exec(own)?.[1] ?? null : null;
};

/** Whether the relay's word on its build (`{t:'build'}`) says this page is an older one. */
export const isOlder = (m, own = buildHere()) => !!own && typeof m?.build === 'string' && m.build !== own;
