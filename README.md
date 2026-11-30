# Markdown Reader for Chrome

Open a raw `.md` or `.markdown` web link to read it in a GitHub-style layout. Fenced code blocks tagged with a supported language (such as `js`, `python`, or `bash`) get syntax colors in both light and dark themes. Untagged blocks stay plain. Relative links and images use the original document URL.

## Install and try it

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder in this repository. No build or package install is needed.
3. Open [Marked’s raw README](https://raw.githubusercontent.com/markedjs/marked/master/README.md), or reload a raw Markdown tab you already have open.
4. Open **Appearance** to choose System, Light, or Dark and adjust the font, text size, reading width, text color, or background. Your choices apply to the next file you open.

The extension changes only raw Markdown documents that Chrome displays over HTTP or HTTPS. HTML pages, local files, and links that start a download are left alone.

Rendering happens in your browser. The extension makes no separate request for the document; images referenced in it can load from their original hosts. [Marked](https://github.com/markedjs/marked) 18.0.11, [Highlight.js](https://github.com/highlightjs/highlight.js) 11.12.0 (common languages), and [DOMPurify](https://github.com/cure53/DOMPurify) 3.4.14 are bundled under `extension/vendor` with their licenses.
