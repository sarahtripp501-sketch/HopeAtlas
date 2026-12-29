/** @type {import('next').NextConfig} */
const nextConfig = {
  // Show the static landing page (public/landing.html) when someone visits the
  // root of hopeatlas.co or www.hopeatlas.co. The app address
  // (app.hopeatlas.co) and every other path are untouched, so the iPhone app
  // and any links people already have (such as Care Circle invite links) keep
  // working exactly as before.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          has: [{ type: "host", value: "hopeatlas\\.co" }],
          destination: "/landing.html",
        },
        {
          source: "/",
          has: [{ type: "host", value: "www\\.hopeatlas\\.co" }],
          destination: "/landing.html",
        },
      ],
    };
  },
};

module.exports = nextConfig;
