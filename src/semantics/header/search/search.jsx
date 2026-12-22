import React from 'react';
import defaultAttributes from './default-attributes.json';
import './styles.scss';

export const Search = ({
  className = defaultAttributes.className,
  children,
}) => {
  const classes = ['search', className].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      {children}
    </div>
  );
};

export default Search;
