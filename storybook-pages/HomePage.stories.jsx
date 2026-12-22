import HtmlInclude from '@src/utils/HtmlInclude.jsx';
import card from '@components/card/card.html';
import '@components/card/styles.scss';

export default {
  title: 'Home Page',
};

export const HomePage = () => (
    <>
    <HtmlInclude html={card} />
    </>
);
