import sanitizeHtml from "sanitize-html";

const TEXT_TAGS = [
  "p",
  "a",
  "img",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "em",
  "strong",
  "b",
  "i",
  "figure",
  "figcaption",
  "hr",
  "br",
  "span",
  "sup",
  "sub",
  "section",
];

const TABLE_TAGS = [
  "table",
  "caption",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
];

// Presentation MathML only. Left out on purpose: `maction` (scriptable),
// `annotation-xml`, `mglyph` and `malignmark` (the elements that let a parser
// cross between MathML and HTML, which mutation XSS relies on).
const MATH_TAGS = [
  "math",
  "semantics",
  "mrow",
  "mstyle",
  "mi",
  "mn",
  "mo",
  "ms",
  "mtext",
  "mspace",
  "mpadded",
  "mphantom",
  "menclose",
  "merror",
  "mfrac",
  "msqrt",
  "mroot",
  "msub",
  "msup",
  "msubsup",
  "munder",
  "mover",
  "munderover",
  "mmultiscripts",
  "mprescripts",
  "mtable",
  "mtr",
  "mtd",
];

const BOOL = /^(?:true|false)$/;
const COUNT = /^\d{1,3}$/;
// Under 10em / 100px: enough for spacing and tall brackets, too little to push
// a formula across the page.
const LENGTH = /^(?:0|-?(?:\d(?:\.\d+)?|\.\d+)(?:em|ex)|\d{1,2}(?:\.\d+)?px)$/;
// Both ends of a footnote link, as Wikipedia, GitHub, pandoc, PHP Markdown and
// Substack write them. Any other id is dropped, so an article can't shadow an
// id the app looks up.
const FOOTNOTE_ID =
  /^(?:user-content-)?(?:cite_(?:note|ref)|fn(?:ref)?|footnote|endnote)[-:_\d]\S*$/;

const ANY = /^/;
const MTABLE_CELL = {
  columnspan: COUNT,
  rowspan: COUNT,
  columnalign: /^(?:left|center|right)$/,
};
const FOOTNOTE_END = { id: FOOTNOTE_ID };

// tag → attribute → the values it may hold. One table, so an attribute can't be
// allowed without saying what it may contain.
const ATTRIBUTES: Record<string, Record<string, RegExp>> = {
  a: {
    href: ANY, // scheme-checked by sanitize-html
    title: ANY,
    role: /^doc-(?:noteref|backlink)$/,
    ...FOOTNOTE_END,
  },
  img: { src: ANY, alt: ANY, title: ANY },
  p: FOOTNOTE_END,
  li: FOOTNOTE_END,
  sup: FOOTNOTE_END,
  section: { role: /^doc-endnotes$/ },
  th: { colspan: COUNT, rowspan: COUNT, scope: /^(?:col|row)(?:group)?$/ },
  td: { colspan: COUNT, rowspan: COUNT },
  math: { display: /^(?:block|inline)$/ },
  mstyle: { displaystyle: BOOL, scriptlevel: /^[+-]?\d$/ },
  mi: { mathvariant: /^normal$/ },
  mo: {
    stretchy: BOOL,
    symmetric: BOOL,
    largeop: BOOL,
    movablelimits: BOOL,
    form: /^(?:prefix|infix|postfix)$/,
    lspace: LENGTH,
    rspace: LENGTH,
    minsize: LENGTH,
    maxsize: LENGTH,
  },
  mspace: { width: LENGTH },
  mpadded: { width: LENGTH },
  mfrac: { linethickness: LENGTH },
  mover: { accent: BOOL },
  munder: { accentunder: BOOL },
  munderover: { accent: BOOL, accentunder: BOOL },
  mtable: { displaystyle: BOOL },
  mtd: MTABLE_CELL,
};

// Allowlist for reader content: article markup only. No scripts, styles,
// iframes, forms, or event handlers. This runs in the worker so the global
// `content` cache is safe for every consumer that renders it.
export function sanitizeContentHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [...TEXT_TAGS, ...TABLE_TAGS, ...MATH_TAGS],
    allowedAttributes: Object.fromEntries(
      Object.entries(ATTRIBUTES).map(([tag, rules]) => [
        tag,
        Object.keys(rules),
      ]),
    ),
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    // Dropped with their contents: sanitize-html's defaults, plus the LaTeX
    // source MathML carries beside the formula.
    nonTextTags: [
      "script",
      "style",
      "textarea",
      "option",
      "annotation",
      "annotation-xml",
    ],
    transformTags: {
      "*": (tagName, attribs) => {
        const rules = ATTRIBUTES[tagName] ?? {};
        return {
          tagName,
          attribs: Object.fromEntries(
            Object.entries(attribs).filter(([name, value]) =>
              rules[name]?.test(value),
            ),
          ),
        };
      },
    },
    // A section is only kept as the endnotes wrapper; any other is unwrapped.
    exclusiveFilter: (frame) =>
      frame.tag === "section" && !frame.attribs.role ? "excludeTag" : false,
  });
}
