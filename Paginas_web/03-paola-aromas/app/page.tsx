import markup from './shop-markup.json';
export const dynamic='force-dynamic';
export default function Home(){return <><div dangerouslySetInnerHTML={{__html:markup}}/><script src="/app.js?v=catalog-1" defer /><script src="/commerce.js?v=catalog-1" defer /><script src="/operations.js?v=catalog-1" defer /><script src="/boutique.js?v=catalog-1" defer /><script src="/customer-space.js?v=catalog-1" defer /><script src="/google-login.js?v=catalog-1" defer /></>}
