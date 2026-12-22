import React from 'react';
import defaultAttributes from './default-attributes.json';
import './styles.scss';

export const Breadcrumbs = ({
  className = defaultAttributes.className,
  children,
}) => {
  const classes = ['breadcrumbs', className].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      {children}
    </div>
  );
};

export default Breadcrumbs;
