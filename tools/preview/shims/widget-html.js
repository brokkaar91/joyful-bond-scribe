// How Android draws our widgets, as HTML: used by tools/preview/widgets.js and by the browser build
// of the app (widget.js). CommonJS, because both Node and Metro read it.

/** The widget as a tree of plain boxes, texts and pictures: our own components worked out. */
function widgetTree(e) {
  if (e === null || e === undefined || e === false) return null;
  if (Array.isArray(e)) return e.map(widgetTree);
  if (typeof e.type === 'function') return widgetTree(e.type(e.props));
  const { children, ...props } = e.props;
  return { type: e.type, props, children: widgetTree(children) };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const size = (v) => (v === 'match_parent' ? '100%' : `${v}px`);
let drawn = 0;

/** Android's rules in CSS: children take their own width unless told otherwise, and a line is as high as its font asks for. */
function html(e, scale) {
  if (!e) return '';
  if (Array.isArray(e)) return e.map((x) => html(x, scale)).join('');
  const s = e.props.style || {};
  if (e.type === 'SvgWidget') {
    // Each picture its own gradient names: they share one page here.
    drawn += 1;
    return e.props.svg.replace(/id="(\w+)"/g, `id="$1x${drawn}"`).replace(/url\(#(\w+)\)/g, `url(#$1x${drawn})`).replace('<svg ', `<svg style="flex-shrink:0;display:block" width="${s.width}" height="${s.height}" `);
  }
  if (e.type === 'ImageWidget') {
    return `<img src="${e.props.image}" alt="" style="width:${e.props.imageWidth}px;height:${e.props.imageHeight}px;border-radius:${e.props.radius || 0}px;flex-shrink:0;display:block">`;
  }
  if (e.type === 'OverlapWidget') {
    return `<div style="position:relative;flex-shrink:0;width:${s.width}px;height:${s.height}px">${[e.children].flat().filter(Boolean).map((x) => `<div style="position:absolute;left:0;top:0">${html(x, scale)}</div>`).join('')}</div>`;
  }
  if (e.type === 'TextWidget') {
    const px = s.fontSize * (e.props.allowFontScaling === false ? 1 : scale);
    return `<div class="text" title="${esc(e.props.text)}" style="font:400 ${px}px/normal ${s.fontFamily},sans-serif;color:${s.color};max-width:100%;overflow-wrap:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${e.props.maxLines || 9};overflow:hidden">${esc(e.props.text)}</div>`;
  }
  const css = { display: 'flex', 'box-sizing': 'border-box', 'min-width': 0, 'flex-direction': s.flexDirection || 'column', 'align-items': s.alignItems || 'flex-start', 'justify-content': s.justifyContent || 'flex-start' };
  if (s.width !== undefined) css.width = size(s.width);
  if (typeof s.width === 'number') css['flex-shrink'] = 0;
  if (s.height !== undefined) css.height = size(s.height);
  if (s.flex !== undefined) css.flex = `${s.flex} 1 0`;
  if (s.flexGap) css.gap = `${s.flexGap}px`;
  if (s.padding) css.padding = `${s.padding}px`;
  if (s.paddingHorizontal) css['padding-inline'] = `${s.paddingHorizontal}px`;
  if (s.paddingVertical) css['padding-block'] = `${s.paddingVertical}px`;
  if (s.paddingTop) css['padding-top'] = `${s.paddingTop}px`;
  if (s.paddingBottom) css['padding-bottom'] = `${s.paddingBottom}px`;
  if (s.marginVertical) css['margin-block'] = `${s.marginVertical}px`;
  if (s.marginTop) css['margin-top'] = `${s.marginTop}px`;
  if (s.borderRadius) css['border-radius'] = `${s.borderRadius}px`;
  if (s.backgroundColor) css.background = s.backgroundColor;
  if (s.backgroundGradient) css.background = `linear-gradient(${s.backgroundGradient.orientation === 'TOP_BOTTOM' ? 180 : 90}deg,${s.backgroundGradient.from},${s.backgroundGradient.to})`;
  if (s.borderWidth) css.border = `${s.borderWidth}px solid ${s.borderColor}`;
  return `<div style="${Object.entries(css).map(([k, v]) => `${k}:${v}`).join(';')}">${html(e.children, scale)}</div>`;
}

module.exports = { esc, html, widgetTree };
