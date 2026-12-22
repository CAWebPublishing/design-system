import React from 'react';
import './styles.scss';

export const MobileControls = () => {
  return (
    <div id="mobile-controls" className="mobile-controlled overlay collapse collapse-horizontal">
      <button
        type="button"
        className="mobile-control toggle-menu ca-gov-icon-close-mark fs-1"
        data-bs-toggle="collapse"
        data-bs-target=".mobile-controlled"
        aria-expanded="false"
        aria-controls="mobile-controls"
        aria-label="Closes the navigation menu"
      />
    </div>
  );
};

export default MobileControls;
