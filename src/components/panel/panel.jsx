import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function Panel(props) {
  const values = { ...defaultAttributes, ...props };
  const Tag0 = /^[a-z][a-z0-9-]*$/.test(String(values.titleHeadingLevel || '').trim().toLowerCase()) ? String(values.titleHeadingLevel).trim().toLowerCase() : "h4";

  return (
    <div className={["card", (values["layout"] != null && values["layout"] === "custom" ? "card-default".replaceAll('{{value}}', String(values["layout"])) : ''), (values["layout"] != null && values["layout"] !== "custom" ? "card-{{value}}".replaceAll('{{value}}', String(values["layout"])) : ''), values.className].filter(Boolean).join(' ')}>
      <div className={["card-header"].filter(Boolean).join(' ')}>
        <Tag0>{values.title ?? ''}</Tag0>
        {values["showButton"] != null && values["showButton"] === true && (
          <div className={["options"].filter(Boolean).join(' ')}>
            <a className={[`btn btn-${values.layout ?? ''}`].filter(Boolean).join(' ')} href={values.buttonLinkUrl ?? ''} target={values.buttonLinkTarget ?? ''}>{`${values.buttonLinkText ?? ''}`}</a>
          </div>
        )}
      </div>
      <div className={["card-body"].filter(Boolean).join(' ')}>{`${values.content ?? ''}`}</div>
    </div>
  );
}
