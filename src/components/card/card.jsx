import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function Card(props) {
  const values = { ...defaultAttributes, ...props };
  const Tag0 = typeof values["titleHeadingLevel"] === 'string' && /^[a-z][a-z0-9-]*$/.test(values["titleHeadingLevel"].trim().toLowerCase()) && !["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"].includes(values["titleHeadingLevel"].trim().toLowerCase()) ? values["titleHeadingLevel"].trim().toLowerCase() : "h4";

  return (
    <div className={["card", "card", (values["layout"] != null && values["layout"] === "custom" ? "card-default".replaceAll('{{value}}', String(values["layout"])) : ''), (values["layout"] != null && values["layout"] !== "custom" ? "card-{{value}}".replaceAll('{{value}}', String(values["layout"])) : ''), "card-image-top", values.className].filter(Boolean).join(' ')}>
      {values["showImage"] != null && values["showImage"] === true && (
        <img src={values.image ?? ''} />
      )}
      {values["showTitle"] != null && values["showTitle"] === true && (
        <div className={["card-header"].filter(Boolean).join(' ')}>
          <Tag0>{values.title ?? ''}</Tag0>
          {values["showButton"] != null && values["showButton"] === true && (
            <div className={["options"].filter(Boolean).join(' ')}>
              <a className={[`btn btn-${values.layout ?? ''}`].filter(Boolean).join(' ')} href={values.buttonLinkUrl ?? ''} target={values.buttonLinkTarget ?? ''}>{`${values.buttonLinkText ?? ''}`}</a>
            </div>
          )}
        </div>
      )}
      <div className={["card-body"].filter(Boolean).join(' ')}>{`${values.content ?? ''}`}</div>
      {values["showFooter"] != null && values["showFooter"] === true && (
        <div className={["card-footer"].filter(Boolean).join(' ')}>{values.footer ?? ''}</div>
      )}
    </div>
  );
}
