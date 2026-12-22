import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function Panel(props) {
  const values = { ...defaultAttributes, ...props };
  const Tag0 = /^[a-z][a-z0-9-]*$/.test(String(values.titleHeadingLevel || '').trim().toLowerCase()) ? String(values.titleHeadingLevel).trim().toLowerCase() : "h4";

  return (
    <div className={["panel", values.className].filter(Boolean).join(' ')}>
      <div className={["card-header"].filter(Boolean).join(' ')}>
        <Tag0>{values.title ?? ''}</Tag0>
        <div className={["options"].filter(Boolean).join(' ')}>
          <a href={values.buttonLinkUrl ?? ''} target={values.buttonLinkTarget ?? ''}></a>
        </div>
      </div>
    </div>
  );
}
