/** Match query-based sheets without treating every sheet of a page as active. */
export function sidebarRouteMatches(route,location,descendants=false){
  if(!route||route==='#')return false;
  const target=new URL(route,'https://sidebar.local');
  const clean=pathname=>pathname.replace(/\/+$/,'')||'/';
  const current=clean(location.pathname),expected=clean(target.pathname);
  if(current!==expected&&!(descendants&&current.startsWith(expected+'/')))return false;
  const query=new URLSearchParams(location.search||'');
  return [...target.searchParams].every(([key,value])=>query.get(key)===value);
}
export function sidebarItemMatches(item,location,descendants=false){
  if(typeof item.isActive==='function')return item.isActive(location.pathname);
  return sidebarRouteMatches(item.route,location,descendants)||Boolean(item.defaultRoute&&!new URLSearchParams(location.search||'').has('section')&&sidebarRouteMatches(item.defaultRoute,location));
}
