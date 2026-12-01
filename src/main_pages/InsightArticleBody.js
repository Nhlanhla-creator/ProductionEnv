import React, { useMemo } from 'react';
import styled from 'styled-components';

const Body = styled.div`
  display: flow-root;
  min-width: 0;
  overflow-wrap: anywhere;

  img {
    max-width: 100%;
    height: auto;
  }

  pre {
    white-space: pre-wrap;
  }
`;

const TableContainer = styled.div`
  max-width: 100%;
  overflow-x: auto;
`;

const formattingTags = new Set([
  'a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'cite', 'code', 'dd',
  'details', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'h1', 'h2',
  'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'li', 'mark', 'ol', 'p',
  'pre', 'q', 's', 'small', 'span', 'strong', 'sub', 'summary', 'sup',
  'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'time', 'tr', 'u', 'ul',
]);

const skippedTags = new Set([
  'embed', 'head', 'iframe', 'link', 'meta', 'noscript', 'object',
  'script', 'style', 'template', 'title',
]);

const tableStructureTags = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr']);

const normalizeTitle = (text) =>
  (text || '').replace(/\s+/g, ' ').trim().toLowerCase();

function safeUrl(value, allowedProtocols) {
  if (!value?.trim()) return undefined;

  try {
    const url = new URL(value, document.baseURI);
    return allowedProtocols.includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function renderNode(node, key) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE ||
      node.namespaceURI !== 'http://www.w3.org/1999/xhtml') return null;

  const tag = node.localName;
  if (skippedTags.has(tag)) return null;

  if (tag === 'img') {
    const src = safeUrl(node.getAttribute('src'), ['https:', 'http:']);
    return src ? <img key={key} src={src} alt={node.getAttribute('alt') || ''} loading="lazy" /> : null;
  }

  if (tag === 'br' || tag === 'hr') return React.createElement(tag, { key });

  const children = Array.from(node.childNodes, renderNode);
  if (tableStructureTags.has(tag)) {
    return renderTableElement(tag, key, children);
  }
  if (!formattingTags.has(tag)) return <React.Fragment key={key}>{children}</React.Fragment>;

  const props = { key };
  if (tag === 'a') {
    props.href = safeUrl(node.getAttribute('href'), ['https:', 'http:', 'mailto:', 'tel:']);
  } else if (tag === 'ol') {
    props.start = node.getAttribute('start') ?? undefined;
  } else if (tag === 'td' || tag === 'th') {
    props.colSpan = node.getAttribute('colspan') ?? undefined;
    props.rowSpan = node.getAttribute('rowspan') ?? undefined;
  } else if (tag === 'time') {
    props.dateTime = node.getAttribute('datetime') ?? undefined;
  }

  return React.createElement(tag === 'h1' ? 'h2' : tag, props, children);
}

function renderTableElement(tag, key, children) {
  const rows = children.filter((child) => typeof child !== 'string' || child.trim());
  if (tag === 'table') {
    return <TableContainer key={key}><table>{rows}</table></TableContainer>;
  }
  return React.createElement(tag, { key }, rows);
}

function renderBody(content, title) {
  if (!content?.trim() || typeof document === 'undefined') return null;

  // Parse in an inert template, then rebuild only supported markup in React.
  const template = document.createElement('template');
  template.innerHTML = content;

  const heading = template.content.querySelector('h1, h2, h3, h4, h5, h6');
  const articleTitle = normalizeTitle(title);
  if (heading && articleTitle) {
    const headingCopy = heading.cloneNode(true);
    headingCopy.querySelectorAll('br').forEach((lineBreak) => lineBreak.replaceWith(' '));
    if (normalizeTitle(headingCopy.textContent) === articleTitle) heading.remove();
  }

  return Array.from(template.content.childNodes, renderNode);
}

export default function InsightArticleBody({ content, title, style }) {
  const body = useMemo(() => renderBody(content, title), [content, title]);
  return <Body style={style}>{body}</Body>;
}
