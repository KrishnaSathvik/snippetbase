// Search Console checks this exact URL and does not follow the redirect
// Vercel would otherwise apply because cleanUrls strips ".html".
const BODY = 'google-site-verification: google4ab21dcd5cd8bd84.html';

export default function middleware(request) {
  if (new URL(request.url).pathname === '/google4ab21dcd5cd8bd84.html') {
    return new Response(BODY, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }
}

export const config = {
  matcher: '/google4ab21dcd5cd8bd84.html',
};
