export const sectionLabels:Record<string,string>={
  welcome:'Welcome message',articles:'Published articles',help:'Knowledge base',report:'Request status chart',
  search:'Search',new:'New request',mine:'My requests',table:'Request table'
};
export const requiredModules=['table','search','new','mine'];
export function supportSections(saved:string[]=[]){
  const sections=[...new Set(saved.filter(id=>id in sectionLabels && id!=='articles'))];
  if(!sections.includes('table'))sections.unshift('table');
  for(const id of requiredModules)if(!sections.includes(id))sections.push(id);
  return sections;
}
export const defaultSections=(type:string)=>type==='DOCUMENTATION'?['welcome','articles']:[...requiredModules,'help','report'];
