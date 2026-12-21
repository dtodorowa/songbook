import adapter from "@sveltejs/adapter-vercel";

/** @type {import('@sveltejs/kit').Config} */
const config = {
  kit: {
    // Pages render in the browser from IndexedDB; the only server code is /api/library.
    adapter: adapter(),
  },
};

export default config;
