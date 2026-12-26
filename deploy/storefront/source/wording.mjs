// Removes "original" as a claim about the designs on every customer page and script, until the
// origin of the artwork is settled. Uses that mean "source" or "first" are not in the word list and
// stay: refunds to the original payment method, original size, original image, original board.
const PHRASES = [
  ['Original graphics.', 'Bold graphics.'],
  // Shop cards: the notice above the grid and the label on each card already say this.
  ["'Concept imagery / not for sale'", "''"],
  ["'Specifications and sizes remain unconfirmed.'", "''"],
  ['DESIGN ARCHIVE / CONCEPTS, NOT FINISHED STOCK', 'DESIGN CONCEPTS'],
  // Homepage: one notice at the top, one sentence in the story section.
  ["p.name.toUpperCase()+' / DESIGN CONCEPT'", 'p.name.toUpperCase()'],
  ['COSMIC EDITION / DESIGN CONCEPT', 'COSMIC EDITION'],
  ['<p class="six-note">Design concepts · Online orders are not open.</p>', ''],
  ['<p class="footer-note">Design preview · Purchases are not available.</p>', '<p class="footer-note">© 2026 ASRYO / India</p>'],
  ['Original design. A considered first chapter.', 'Considered design. A first chapter.'],
  ['built around original design, expressive', 'built around graphic design, expressive'],
  // One message about the first drop: its pieces are not chosen yet.
  ['Explore DROP 001', 'See the designs'],
  ['Discover the first drop.', 'See the designs.'],
  ['Originality over repetition.', 'Expression over repetition.'],
  ["clothing concepts: originals, ongoing", "clothing concepts: early designs, ongoing"],
];

export function plainWording(text) {
  let out = text;
  for (const [from, to] of PHRASES) out = out.replaceAll(from, to);
  // Captions say "design concept" without "AI-generated" (owner's choice, 24 Dec 2026). Two uses stay on purpose:
  // the Policies answer to "Are the photographed products manufactured?" and the notice on AI chat advice.
  out = out.replace(/\bAI(?:-generated|-made)? (ASRYO visual|design mockup|T-shirt design|design preview|clothing concept|concept image|concept mockup|images show|reference-based|HD redesign)/g,
    (m, next) => next[0].toUpperCase() + next.slice(1));
  // Capitals move to the next word: "Original graphics" -> "Graphics", "An original red" -> "A red".
  return out.replace(/\b(?:(an) )?(original) (ASRYO|DROP 001|Indian|cosmic|graphic-first|graphics?|artwork|designs?|clothing|oversized|streetwear|violet|purple-blue|red|concepts?|T-shirts?|lettering|archived|lookbook|front)\b/gi,
    (m, an, original, next) => {
      if (an) return (/^[aeiou]/i.test(next) ? an : an[0]) + ' ' + next;
      return original[0] === 'O' ? next[0].toUpperCase() + next.slice(1) : next;
    });
}

export async function reword(res) {
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || !/text\/html|javascript/.test(type) || !res.body) return res;
  const headers = new Headers(res.headers);
  for (const k of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(k);
  return new Response(plainWording(await res.text()), { status: res.status, statusText: res.statusText, headers });
}
