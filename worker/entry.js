import app from './index.js'
import {tourAsset,prepareAsset} from './tour-media.js'
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  if(path.startsWith('/360tour/')){
   if(PHS_STAGE_TOUR && path.startsWith('/360tour/prepare/'))
    return prepareAsset(req,env.BUCKET,PHS_TOUR.sizes,path.slice('/360tour/prepare/'.length))
   const file=PHS_TOUR.files[path]
   if(file)return tourAsset(req,env.BUCKET,path,file)
  }
  return app.fetch(req,env)
 }
}
