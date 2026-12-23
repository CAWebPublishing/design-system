import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function Profilebanner(props) {
  const { className } = { ...defaultAttributes, ...props };
  const classes = ['profilebanner', className].filter(Boolean).join(' ');

  return <div className={classes} />;
}
