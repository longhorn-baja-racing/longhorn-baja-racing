"use client"

import { useEffect } from "react"

/*
  A signature in the browser console: the monstera leaf with the original
  developer's name and links centered beside it. Logged once per page load.
*/

const LEAF = [
  "                       ##",
  "                     ######",
  "                  ############",
  "              ####################",
  "           #######################",
  "          #######################",
  "      #   #####################     #####",
  "    #####   #################   #########",
  "   ########    ############ ############",
  "  ############    ###################    :::::",
  "  ###############   ##############     :::::::",
  "    #####################:#####     :::::::::::",
  "        ################::###    ::::::::::::::",
  " #####       ###########::###:::::::::::::::%%%",
  "  ##########     #######::######:::::%%%%%%%%%",
  "   ############### ####::#############%%%%%%%",
  "    :::::::############:::#######     %%%%%%%",
  "     ::::::::::########:::####   %%%%%%%%%%",
  "       :::::::::::#####:::#####%%%%%%%%%%",
  "         :::::::::::###:::###%%%%%%%%%%",
  "             ::::::::#::::##%%%%%%%",
  "                      ::::##",
]

const INFO = ["Cyrus Nil", "cnil.dev", "github.com/cnil-git"]
const GAP = 4
const LEAF_STYLE = "color: #4f8a3c; font-family: monospace; line-height: 1.1"
const INFO_STYLE = "color: #c4441c; font-family: monospace; line-height: 1.1; font-weight: bold"

let logged = false

/**
 * The leaf and the info go in as %s arguments: the leaf is drawn with "%"
 * characters, which the format string itself would read as specifiers.
 */
function signature() {
  const width = Math.max(...LEAF.map((l) => l.length))
  const infoWidth = Math.max(...INFO.map((l) => l.length))
  const first = Math.round((LEAF.length - INFO.length) / 2)
  const lines = LEAF.map((line, i) => {
    const info = INFO[i - first]
    if (!info) return line
    const pad = Math.floor((infoWidth - info.length) / 2)
    return [line + " ".repeat(width - line.length + GAP + pad), info] as const
  })
  let format = ""
  const args: string[] = []
  for (const line of lines) {
    if (typeof line === "string") {
      format += "%c%s\n"
      args.push(LEAF_STYLE, line)
    } else {
      format += "%c%s%c%s\n"
      args.push(LEAF_STYLE, line[0], INFO_STYLE, line[1])
    }
  }
  return [format, ...args]
}

export default function ConsoleSignature() {
  useEffect(() => {
    if (logged) return
    logged = true
    console.log(...signature())
  }, [])
  return null
}
