import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticate } from '@/lib/auth/authorize';
import { createReport } from '@/lib/auth/privacy';
export const runtime='nodejs';
const schema=z.object({messageId:z.string().trim().min(1).max(160),conversationId:z.string().trim().min(1).max(160).nullable().default(null),reason:z.enum(['harmful','sexual','violent','hate','misinformation','other']),details:z.string().trim().max(500).nullable().default(null),contentExcerpt:z.string().trim().min(1).max(1000)});
export async function POST(request:Request){const auth=await authenticate();if(auth.response)return auth.response;const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:'Invalid content report.'},{status:400});try{return NextResponse.json({ok:true,report:createReport({reporterEmail:auth.user.email,...parsed.data})})}catch(error){const message=error instanceof Error?error.message:'Could not submit report.';return NextResponse.json({error:message},{status:message.startsWith('Too many')?429:500})}}
