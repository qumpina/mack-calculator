# jsPDF 4.2.1

Self-contained UMD distribution from the official tagged release:
https://github.com/parallax/jsPDF/blob/v4.2.1/dist/jspdf.umd.min.js

License: MIT, included in `jspdf.LICENSE`. Type declarations from the same release
are stored in `src/vendor/jspdf.d.ts`.

The distribution is served locally and loaded only when downloading a PDF.
It is vendored because the development environment cannot access the npm registry.
No CDN or server-side PDF service is used. Only text, lines and tables are generated;
optional HTML rendering plugins are not used.
