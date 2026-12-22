export default function HtmlInclude({ html, as: Tag = 'div', className }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
