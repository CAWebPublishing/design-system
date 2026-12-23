/* 
 * Card Component
 * Renders a card with optional header, subheading, content, image, button, and footer.
 */
import React from 'react';

import './styles.scss';

export default function Card({
    layout = 'default',
    showImage = 'off',
    image = '',
    showTitle = 'off',
    title = '',
    titleHeadingLevel = 'h4',
    titleColor = '',
    content = '',
    contentBgColor = '',
    showButton = 'off',
    buttonLinkText = '',
    buttonUrl = '#',
    showFooter = 'off',
    footerText = '',
    footerColor = ''
}) {
    const layoutClass = layout === 'custom' ? 'default' : layout;
    
    // Render the image tag if imgSrc is provided, with the appropriate rounded class based on imgRounded.
    const imgTag = "on" === showImage && image 
      ? <img src={image} className="card-img-top img-fluid" />
      : '';
  
    const header = "on" === showTitle && title
        ? <div className={ `card-header pb-0 mb-0 border-bottom-0` } style={{ color: titleColor }}>
            { React.createElement(titleHeadingLevel, null, title) }
        </div>
        : '';

    let buttonClass = 'light';
    switch( layout ) {
        case 'overstated':
        buttonClass = 'main';
        break;
        case 'understated':
        buttonClass = 'alt';
        break;
        case 'standout':
        buttonClass = 'standout';
        break;
    }

    const buttonComponent = "on" === showButton && "" !== buttonUrl && "" !== buttonLinkText ? <a href={ buttonUrl } className={ `btn btn-${buttonClass}` } target="_blank">{ buttonLinkText }</a> : '';
    
    const footerTag = "on" === showFooter && footerText
       ? 
       <div className={ `card-footer` } style={{ color: footerColor }}>
           { footerText }
       </div>
       : '';

    return (
        <div className={`card card-${layoutClass}`}>
            { imgTag }
            { header}
            <div className={`card-body`} style={{ backgroundColor: contentBgColor }}>
                <div dangerouslySetInnerHTML={{ __html: content }}></div>
                { buttonComponent }
            </div>
            { footerTag }
        </div>
    );
};
