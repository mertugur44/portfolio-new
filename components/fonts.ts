import local from 'next/font/local';

/** Başlıklar ve hikâye yazıları: IM Fell English. İki font da Türkçe harfli birer alt kümedir, lisansları yanlarındadır. İlk kare beklemesin diye önceden istenmez. */
const fell = local({ src: '../app/fonts/fell.woff2', variable: '--font-fell', preload: false, display: 'swap' });
/** Diğer bütün yazılar: EB Garamond, orta kalınlıkta. Küçük harfleri alçaktır; size-adjust onu verilen ölçüde göze doğru boyda gösterir. */
const garamond = local({ src: '../app/fonts/garamond.woff2', variable: '--font-garamond', display: 'swap', adjustFontFallback: false, declarations: [{ prop: 'size-adjust', value: '120%' }] });

export const FONTS = `${fell.variable} ${garamond.variable}`;
