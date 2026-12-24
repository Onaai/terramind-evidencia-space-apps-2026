import market from './market.js';
export default function daily(req,res){
 req.url='/api/market?daily=1';
 return market(req,res);
}
