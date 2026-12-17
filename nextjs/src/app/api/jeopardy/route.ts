import { NextResponse } from "next/server";
import { createGame } from "./store";

export async function POST() {
  return NextResponse.json(await createGame());
}
