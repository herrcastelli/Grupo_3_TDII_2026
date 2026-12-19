export const dynamic='force-dynamic';
export async function POST(){return Response.json({error:'Los pagos en línea están desactivados en esta tienda.'},{status:410,headers:{'Cache-Control':'no-store'}});}
