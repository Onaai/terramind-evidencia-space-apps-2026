// IDESF WMTS EPSG:4326, north-west origin, 256 pixels per tile.
// Only request tiles intersecting the visible area. No prefetch or local archive.
export function tilesFor([west,south,east,north],zoom){
 if(!Number.isInteger(zoom)||zoom<13||zoom>18||![west,south,east,north].every(Number.isFinite)
   ||west>=east||south>=north||east< -63.42||west> -57.93||north< -34.83||south> -27.67)return [];
 const z=zoom-6,span=5.625/(2**z),x0=-66.6826171875,y0=-26.67060546875;
 const left=Math.floor((west-x0)/span),right=Math.ceil((east-x0)/span);
 const top=Math.floor((y0-north)/span),bottom=Math.ceil((y0-south)/span);
 if((right-left)*(bottom-top)>30)return [];
 const tiles=[];
 for(let x=left;x<right;x++)for(let y=top;y<bottom;y++){
  const w=x0+x*span,n=y0-y*span;
  const params=new URLSearchParams({SERVICE:'WMTS',REQUEST:'GetTile',VERSION:'1.0.0',LAYER:'buscadorParcelas',STYLE:'',TILEMATRIXSET:'EPSG:4326',TILEMATRIX:'EPSG:4326:'+z,TILECOL:x,TILEROW:y,FORMAT:'image/png'});
  tiles.push({url:'https://www.santafe.gob.ar/idesf/geowebcache/service/wmts?'+params,bounds:[[n-span,w],[n,w+span]]});
 }
 return tiles;
}
