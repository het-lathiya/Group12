-- Presentation rules for the course documents. The Markdown text is not changed.
local title = nil
local images = {}

local function latex_escape(s)
  s = s:gsub("\\", "\0BS\0")
  s = s:gsub("([#$%%&_{}])", "\\%1")
  s = s:gsub("~", "\\textasciitilde{}"):gsub("%^", "\\textasciicircum{}")
  s = s:gsub("\0BS\0", "\\textbackslash{}")
  return s
end

-- Unicode symbols missing from the text fonts are typeset with a symbol font or as math.
local symbols = {
  ["→"] = "\\ensuremath{\\rightarrow}", ["←"] = "\\ensuremath{\\leftarrow}",
  ["✓"] = "\\ensuremath{\\checkmark}", ["≤"] = "\\ensuremath{\\leq}", ["≥"] = "\\ensuremath{\\geq}",
}
local emoji = {
  ["🎉"] = "[party popper]", ["🫥"] = "[dotted face]", ["⏰"] = "[alarm clock]",
  ["🤔"] = "[thinking face]", ["🙁"] = "[frowning face]", ["🔇"] = "[muted speaker]", ["🧙"] = "[mage]",
}

local function with_symbols(escaped)
  for k, v in pairs(symbols) do escaped = escaped:gsub(k, v) end
  for k, v in pairs(emoji) do escaped = escaped:gsub(k, v) end
  return escaped
end

-- Break points for long inline code (paths, commands, identifiers).
local function chop_runs(e)
  -- Long letter/digit runs (hashes, identifiers) may break every 8 characters.
  return (e:gsub("(%w+)", function(run)
    if #run <= 14 then return run end
    return (run:gsub("(%w%w%w%w%w%w%w%w)", "%1\\allowbreak{}"))
  end))
end

local function breakable(s)
  local e = latex_escape(s)
  e = e:gsub("(%l)(%u)", "%1\\allowbreak{}%2")
  e = chop_runs(e)
  e = e:gsub("%(", "\\allowbreak{}(")
  e = e:gsub("([/%.:=,;])", "%1\\allowbreak{}")
  e = e:gsub("\\_", "\\_\\allowbreak{}")
  e = e:gsub("%-", "-\\allowbreak{}")
  return with_symbols(e)
end

function Header(h)
  if h.level == 1 and title == nil then
    title = pandoc.utils.stringify(h.content)
    return {}
  end
  h.level = math.max(1, h.level - 1)
  return h
end

function CodeBlock(cb)
  if cb.classes:includes("mermaid") then return {} end
  local text = cb.text
  for k, v in pairs(emoji) do text = text:gsub(k, v) end
  text = text:gsub("→", "->"):gsub("✓", "[ok]")
  return pandoc.RawBlock("latex",
    "\\begin{tbcodebox}\n\\begin{Verbatim}[fontsize=\\scriptsize,breaklines,breakanywhere]\n" ..
    text:gsub("\n+$", "") .. "\n\\end{Verbatim}\n\\end{tbcodebox}")
end

function Code(c)
  return pandoc.RawInline("latex", "\\tbcode{" .. breakable(c.text) .. "}")
end

function Str(s)
  local t = s.text
  if utf8.len(t) and utf8.len(t) > 24 and t:find("[_/%.%-]") then
    local e = with_symbols(latex_escape(t))
    e = e:gsub("\\_", "\\_\\allowbreak{}"):gsub("([/%.%-])", "%1\\allowbreak{}")
    return pandoc.RawInline("latex", e)
  end
  if t:find("[\128-\255]") then
    local out = with_symbols(latex_escape(t))
    if out ~= latex_escape(t) then return pandoc.RawInline("latex", out) end
  end
  return s
end

-- Inline HTML: <br> becomes a line break; anything else (placeholders such as <id>) is printed as text.
function RawInline(r)
  if r.format == "html" then
    if r.text:match("^<br%s*/?>$") then return pandoc.LineBreak() end
    return pandoc.Str(r.text)
  end
  return r
end

function RawBlock(r)
  if r.format == "html" then return pandoc.Para({ pandoc.Str(r.text) }) end
  return r
end

function Link(l)
  if l.target:match("^https?:") or l.target:match("^mailto:") then return l end
  return l.content
end

function Image(img)
  table.insert(images, img.src)
  local dir = os.getenv("TB_SRC_DIR")
  if dir and not img.src:match("^/") and not img.src:match("^https?:") then
    img.src = dir .. "/" .. img.src
  end
  return img
end

function Figure(f)
  local img = nil
  pandoc.walk_block(f, { Image = function(i) img = i end })
  if not img then return f end
  local cap = pandoc.utils.stringify(f.caption.long)
  return pandoc.RawBlock("latex",
    "\\begin{center}\\includegraphics[width=\\textwidth,height=0.72\\textheight,keepaspectratio]{" ..
    img.src .. "}\\\\[0.3em]{\\small\\itshape " .. with_symbols(latex_escape(cap)) .. "}\\end{center}")
end

-- Wide tables wrap: each column is at least as wide as its longest word, and the rest of the
-- text width is shared in proportion to the column's average cell length (to the power 1.3).
local CHARS_PER_LINE = 128 -- footnotesize text across the full text width
local function cell_text(cell) return pandoc.utils.stringify(cell.contents) end
function Table(t)
  local ncol = #t.colspecs
  local sumlen, count, maxword = {}, {}, {}
  for i = 1, ncol do sumlen[i] = 0; count[i] = 0; maxword[i] = 3 end
  local function scan(rows)
    for _, row in ipairs(rows) do
      for i, cell in ipairs(row.cells) do
        if i <= ncol then
          local txt = cell_text(cell)
          sumlen[i] = sumlen[i] + math.min(utf8.len(txt) or #txt, 600); count[i] = count[i] + 1
          for w in txt:gmatch("%S+") do maxword[i] = math.max(maxword[i], math.min(utf8.len(w) or #w, 28)) end
          -- Monospace words are about 1.4 times wider than text words.
          pandoc.walk_block(pandoc.Div(cell.contents), { RawInline = function(r)
            if not r.text:match("^\\tbcode{") then return end
            local plain = r.text:gsub("\\allowbreak{}", ""):gsub("^\\tbcode{", ""):gsub("}$", "")
            plain = plain:gsub("\\textbackslash{}", "\\"):gsub("\\([#$%%&_{}])", "%1")
            for w in plain:gmatch("[^%s/]+/?") do
              maxword[i] = math.max(maxword[i], math.min(math.ceil(1.4 * #w), 28))
            end
          end })
        end
      end
    end
  end
  scan(t.head.rows)
  for _, body in ipairs(t.bodies) do scan(body.body) end
  local mins, minsum, weights, wsum = {}, 0, {}, 0
  for i = 1, ncol do
    mins[i] = (maxword[i] + 3) / CHARS_PER_LINE; minsum = minsum + mins[i]
    weights[i] = math.max(sumlen[i] / math.max(count[i], 1), 2) ^ 1.3; wsum = wsum + weights[i]
  end
  local spare = math.max(0, 0.98 - minsum)
  local widths, total = {}, 0
  for i = 1, ncol do widths[i] = mins[i] + spare * weights[i] / wsum; total = total + widths[i] end
  for i = 1, ncol do t.colspecs[i] = { t.colspecs[i][1], 0.98 * widths[i] / total } end
  return { pandoc.RawBlock("latex", "\\begingroup\\tbtable"), t, pandoc.RawBlock("latex", "\\endgroup") }
end

function Pandoc(doc)
  doc.meta.title = pandoc.MetaString(title or "Course document")
  local f = os.getenv("TB_IMAGE_LIST")
  if f then
    local h = io.open(f, "w")
    for _, s in ipairs(images) do h:write(s, "\n") end
    h:close()
  end
  return doc
end

return {
  { Header = Header, CodeBlock = CodeBlock, Code = Code, Link = Link, Image = Image, RawInline = RawInline, RawBlock = RawBlock },
  { Str = Str },
  { Figure = Figure, Table = Table, Pandoc = Pandoc },
}
