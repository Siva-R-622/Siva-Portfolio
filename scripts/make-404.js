// Vercel serves 404.html with a real 404 status for unknown addresses.
// It is the same app, which then shows its own "not found" page.
import { copyFileSync } from 'node:fs';

copyFileSync('dist/index.html', 'dist/404.html');
