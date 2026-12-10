/// <reference path="../pb_data/types.d.ts" />
// Разрешаем показывать мини-апп внутри Telegram (десктоп и веб открывают его во фрейме)
routerUse((e) => {
  if (!e.request.url.path.startsWith("/_/")) {
    e.response.header().del("X-Frame-Options");
  }
  return e.next();
});
