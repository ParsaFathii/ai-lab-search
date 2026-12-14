<div dir="rtl" align="right">

# آزمایشگاه جست‌وجو — از BFS تا A*

شش الگوریتم جست‌وجوی کلاسیک — BFS، DFS، UCS، حریصانه‌ی بهترین‌اول، A* و A* وزن‌دار — روی یک شبکه‌ی قابل‌ویرایش، گام‌به‌گام و با نمایش زنده‌ی مجموعه‌ی باز و بسته. برای درس هوش مصنوعی ساختمش تا فرق «بهینگی در تعداد حرکت» با «بهینگی در هزینه» و اثر هیورستیکِ ناپذیرفتنی را در عمل ببینم، نه فقط در شبه‌کد.

**دموی آنلاین:** <https://parsafathii.github.io/ai-lab-search/>

![نمای دسکتاپ](docs/media/screenshot-desktop-fa.png)

در دمو می‌شود دیوار کشید، برای خانه‌ها هزینه‌ی ۱ تا ۹ تعریف کرد، شروع و هدف را جابه‌جا کرد، بین پنج هیورستیک انتخاب کرد (منهتن×۲ ناپذیرفتنی است و باز شدن دوباره‌ی گره‌ها را نشان می‌دهد)، ضریب w در A* وزن‌دار را از ۱ تا ۵ برد و هر شش الگوریتم را روی همان شبکه با هم مقایسه کرد. کلیدها: Space اجرا، → تک‌گام، R بازنشانی. دوزبانه (فارسی/انگلیسی) و کاملاً آفلاین.

## ساختار مخزن

- `src/` — هسته‌ی الگوریتم‌ها و رابط کاربری دمو
- `python/ai_lab_search/` — پیاده‌سازی مرجع پایتون
- `tests/js/` و `python/tests/` — تست‌های هر دو زبان
- `scripts/build.py` — ساخت `index.html` خودکفا
- `scripts/tools.py` — `serve` / `cross` / `record` / `check`
- `docs/media/` — اسکرین‌شات‌ها و GIF دمو

## اجرای محلی

```bash
python -I scripts/build.py
python -I scripts/tools.py serve
```

هسته‌ی جاوااسکریپت و پیاده‌سازی مرجع پایتون روی ۴۸ سناریو با `python -I scripts/tools.py cross` اعتبارسنجی متقابل می‌شوند؛ خروجی کامل در `docs/cross-results.txt` هست.

## بقیه‌ی مجموعه

[بازی‌ها](https://github.com/ParsaFathii/ai-lab-game) · [ارضای محدودیت](https://github.com/ParsaFathii/ai-lab-csp) · [منطق](https://github.com/ParsaFathii/ai-lab-logic) · [MDP](https://github.com/ParsaFathii/ai-lab-mdp)

[English](README.en.md) · مجوز: [MIT](LICENSE)

</div>
