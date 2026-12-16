import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { sanitizeContentHtml } from "./sanitize.js";

describe("sanitizeContentHtml", () => {
  it("removes script tags and their content", () => {
    const out = sanitizeContentHtml("<p>hi</p><script>alert(1)</script>");
    expect(out).toContain("<p>hi</p>");
    expect(out).not.toContain("script");
  });

  it("strips event-handler attributes", () => {
    const out = sanitizeContentHtml('<p onclick="evil()">x</p>');
    expect(out).not.toContain("onclick");
  });

  it("drops javascript: hrefs but keeps http links", () => {
    expect(
      sanitizeContentHtml('<a href="javascript:alert(1)">a</a>'),
    ).not.toContain("javascript:");
    expect(sanitizeContentHtml('<a href="https://ok.com">a</a>')).toContain(
      "https://ok.com",
    );
  });

  it("removes iframes", () => {
    expect(
      sanitizeContentHtml('<iframe src="https://evil.com"></iframe>'),
    ).not.toContain("iframe");
  });

  it("keeps safe article tags", () => {
    const html =
      '<h2>T</h2><p>p</p><img src="https://x/i.png" alt="i"><blockquote>q</blockquote><pre><code>c</code></pre>';
    const out = sanitizeContentHtml(html);
    for (const tag of [
      "<h2>",
      "<p>",
      "<img",
      "<blockquote>",
      "<pre>",
      "<code>",
    ]) {
      expect(out).toContain(tag);
    }
  });
});

describe("sanitizeContentHtml — tables", () => {
  it("keeps table structure, spans and header scope", () => {
    const html =
      '<table><caption>C</caption><thead><tr><th scope="col" colspan="2">H</th></tr></thead><tbody><tr><td rowspan="2">a</td><td>b</td></tr></tbody><tfoot><tr><td>f</td></tr></tfoot></table>';
    expect(sanitizeContentHtml(html)).toBe(html);
  });

  it("drops presentational and scripted table attributes", () => {
    expect(
      sanitizeContentHtml(
        '<table style="position:fixed" width="9999" onclick="x()"><tr><td bgcolor="red" style="color:red" colspan="x">a</td></tr></table>',
      ),
    ).toBe("<table><tr><td>a</td></tr></table>");
  });
});

describe("sanitizeContentHtml — math", () => {
  it("keeps presentation MathML with its layout attributes", () => {
    const html =
      '<math display="block"><mrow><mstyle displaystyle="true" scriptlevel="0"><mfrac linethickness="0"><mi mathvariant="normal">D</mi><msup><mi>t</mi><mn>2</mn></msup></mfrac></mstyle><mo stretchy="false">(</mo><mspace width="0.167em"></mspace><mtable><mtr><mtd columnalign="right"><mtext>if</mtext></mtd></mtr></mtable></mrow></math>';
    expect(sanitizeContentHtml(html)).toBe(html);
  });

  it("drops links, colours, styles and handlers from MathML", () => {
    expect(
      sanitizeContentHtml(
        '<math href="javascript:alert(1)" xlink:href="javascript:alert(1)" onclick="x()" style="position:fixed"><mi mathcolor="red" mathbackground="red" href="https://evil.com" id="app">x</mi></math>',
      ),
    ).toBe("<math><mi>x</mi></math>");
  });

  it("drops lengths that could push a formula over the page", () => {
    expect(
      sanitizeContentHtml(
        '<math><mspace width="99999em"></mspace><mo minsize="1.2em" maxsize="500em">(</mo><mpadded width="0" voffset="-90em"><mi>x</mi></mpadded></math>',
      ),
    ).toBe(
      '<math><mspace></mspace><mo minsize="1.2em">(</mo><mpadded width="0"><mi>x</mi></mpadded></math>',
    );
  });

  it("drops the LaTeX source that sits beside the formula", () => {
    expect(
      sanitizeContentHtml(
        '<math><semantics><mi>x</mi><annotation encoding="application/x-tex">\\vec{x}</annotation><annotation-xml encoding="text/html"><p>no</p></annotation-xml></semantics></math>',
      ),
    ).toBe("<math><semantics><mi>x</mi></semantics></math>");
  });
});

describe("sanitizeContentHtml — footnotes", () => {
  it("keeps sup and sub", () => {
    const html = "<p>H<sub>2</sub>O, x<sup>2</sup></p>";
    expect(sanitizeContentHtml(html)).toBe(html);
  });

  it.each([
    ["cite_note-del-9", "cite_ref-del_9-0"],
    ["fn1", "fnref1"],
    ["fn:1", "fnref:1"],
    ["user-content-fn-1", "user-content-fnref-1"],
    ["footnote-1", "footnote-anchor-1"],
  ])("keeps both ends of a footnote link (%s)", (note, ref) => {
    const html = `<p>x<sup id="${ref}"><a href="#${note}">1</a></sup></p><ol><li id="${note}">n <a href="#${ref}">↩</a></li></ol>`;
    expect(sanitizeContentHtml(html)).toBe(html);
  });

  it("drops every other id, so an article can't shadow the app's own", () => {
    expect(
      sanitizeContentHtml(
        '<p id="app">a</p><ol><li id="sidebar">b</li><li id="footnotes">c</li></ol><sup id="body">d</sup>',
      ),
    ).not.toContain("id=");
  });

  it("keeps an endnotes section and backlink role, but no other section or role", () => {
    const notes =
      '<section role="doc-endnotes"><ol><li id="fn1">n <a href="#fnref1" role="doc-backlink">↩</a></li></ol></section>';
    expect(sanitizeContentHtml(notes)).toBe(notes);
    expect(
      sanitizeContentHtml(
        '<section role="dialog"><p>a</p></section><section><a href="#x" role="button">b</a></section>',
      ),
    ).toBe('<p>a</p><a href="#x">b</a>');
  });
});

// Mutation XSS: markup that is harmless as written but changes meaning when the
// browser re-parses it, usually by crossing between HTML and MathML/SVG. Assert
// on the parsed result, not on the string.
describe("sanitizeContentHtml — hostile markup", () => {
  const ALLOWED_ATTR =
    /^(href|src|alt|title|id|role|display|colspan|rowspan|scope|width)$/;

  it.each([
    '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=alert(1)&gt;">',
    "<form><math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>",
    '<math><annotation-xml encoding="text/html"><script>alert(1)</script><img src=x onerror=alert(1)></annotation-xml></math>',
    '<math><mi><svg><foreignObject><iframe srcdoc="<script>alert(1)</script>"></iframe></foreignObject></svg></mi></math>',
    '<math><mtext><noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript></mtext></math>',
    '<math><maction actiontype="statusline#http://evil.com" xlink:href="javascript:alert(1)">x<mtext>y</mtext></maction></math>',
    '<math><mtext><textarea><a title="</textarea><img src=x onerror=alert(1)>">x</a></textarea></mtext></math>',
    "<table><caption><math><mtext></caption><script>alert(1)</script></table>",
    '<table><tr><td><a href="jav&#x09;ascript:alert(1)">x</a></td></tr></table>',
    '<math display="block&quot; onload=&quot;alert(1)"><mi>x</mi></math>',
    '<sup id="fn1&quot; onclick=&quot;alert(1)">1</sup>',
  ])("leaves nothing executable after re-parsing: %s", (payload) => {
    const once = new JSDOM(`<body>${sanitizeContentHtml(payload)}</body>`)
      .window.document.body.innerHTML;
    const body = new JSDOM(`<body>${once}</body>`).window.document.body;
    expect(
      body.querySelectorAll(
        "script,style,iframe,svg,form,textarea,noscript,maction,mglyph,annotation-xml,foreignObject",
      ),
    ).toHaveLength(0);
    for (const el of body.querySelectorAll("*")) {
      for (const attr of el.attributes) {
        expect(attr.name).toMatch(ALLOWED_ATTR);
        expect(attr.value).not.toMatch(/javascript:/i);
      }
    }
  });
});
