import test from "node:test";
import assert from "node:assert/strict";
import { heroProducts } from "../src/lib/hero-products.js";

test("banner selects distinct website product pictures without third-party images or placeholders", () => {
  const maize = { slug: "maize", name: "Maize", image: "/api/media/maize" };
  const rice = { slug: "rice", name: "Rice", image: "/food-crops/rice.jpg" };
  assert.deepEqual(
    heroProducts([
      maize,
      { slug: "duplicate", image: maize.image },
      { slug: "placeholder", image: "/catalogue-placeholder.svg" },
      { slug: "external", image: "https://images.unsplash.com/photo" },
      { slug: "protocol-relative", image: "//images.example.com/photo" },
      { image: "/missing-slug.jpg" },
      rice,
    ]),
    [maize, rice],
  );
  assert.deepEqual(heroProducts([maize, rice], 1), [maize]);
  const uploaded = {
    slug: "millet",
    image: "https://abarovia.com/api/media/millet",
  };
  assert.deepEqual(heroProducts([uploaded]), [uploaded]);
  assert.deepEqual(
    heroProducts([
      maize,
      {
        ...maize,
        slug: "same-image",
        image: "https://abarovia.com/api/media/maize",
      },
    ]),
    [maize],
  );
  assert.deepEqual(heroProducts([]), []);
});
