// 协议正文排版：rich-text 不识别 <style>，注入内联样式
export function prettifyAgreement(html) {
  if (!html) return ''
  const styles = {
    h1: 'font-size:20px;font-weight:700;color:#1f2937;margin-top:26px;margin-bottom:14px;line-height:1.6;',
    h2: 'font-size:18px;font-weight:600;color:#1f2937;margin-top:24px;margin-bottom:12px;line-height:1.6;',
    h3: 'font-size:16px;font-weight:600;color:#333;margin-top:18px;margin-bottom:10px;line-height:1.6;',
    h4: 'font-size:15px;font-weight:600;color:#333;margin-top:14px;margin-bottom:8px;line-height:1.6;',
    p: 'font-size:15px;color:#4b5563;line-height:1.8;margin-top:0;margin-bottom:12px;word-break:break-word;',
    li: 'font-size:15px;color:#4b5563;line-height:1.8;margin-top:6px;margin-bottom:6px;word-break:break-word;',
    ul: 'margin-top:0;margin-bottom:12px;padding-left:18px;',
    ol: 'margin-top:0;margin-bottom:12px;padding-left:18px;',
    strong: 'font-weight:600;color:#1f2937;',
    b: 'font-weight:600;color:#1f2937;',
    em: 'font-style:italic;',
  }
  return Object.keys(styles).reduce((acc, tag) => {
    return acc.replace(new RegExp('<' + tag + '>', 'g'), '<' + tag + ' style="' + styles[tag] + '">')
  }, html)
}
