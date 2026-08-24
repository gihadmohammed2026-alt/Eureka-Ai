import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticate } from '@/lib/auth/authorize';
import { deleteAccountData } from '@/lib/auth/privacy';
import { SESSION_COOKIE_NAME } from '@/lib/auth/session';
export const runtime='nodejs';
export async function POST(request:Request){const auth=await authenticate();if(auth.response)return auth.response;const parsed=z.object({confirmation:z.literal('DELETE')}).safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:'Type DELETE to confirm permanent account deletion.'},{status:400});try{const deleted=deleteAccountData(auth.user.email);const response=NextResponse.json({ok:true,deleted});response.cookies.set(SESSION_COOKIE_NAME,'',{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0});return response}catch(error){console.error('Account deletion failed',error);return NextResponse.json({error:'Could not delete the account.'},{status:500})}}
