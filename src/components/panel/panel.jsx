import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function Panel(props) {
  const { className } = { ...defaultAttributes, ...props };
  const classes = ['panel', className].filter(Boolean).join(' ');

  return <div className={classes} />;
}
