const $ = id => document.getElementById(id);
let engine = "google";
let step = 0;
let resolved = null;
let query = "";

const googleSteps = [
{
 title:"You press Search",
 kind:"CLIENT / BROWSER", icon:"⌨", caption:"The browser turns your action into a request.",
 text:"You type a query and press Enter. The browser creates a search URL and prepares an HTTPS request to Google's domain. The query is part of the request data — it is not broadcast openly over Wi-Fi.",
 why:"A browser does not magically know the answer. It needs to contact a service that can search an enormous index of web pages.",
 nodes:["client"], packet:"url",
 packetIntro:"Before anything leaves your device, the browser has to form the destination and the information it wants to send.",
 visibility:"<strong>Who can see it?</strong> The browser knows your search text. The Wi-Fi network has not received the search request yet.",
},
{
 title:"Find the server's IP address (DNS)",
 kind:"DNS / NAME LOOKUP", icon:"⌕", caption:"A domain name is looked up so the device can find an IP destination.",
 text:"Your browser or operating system may already have a cached answer. If not, it asks a DNS resolver for the IP address associated with www.google.com. The resolver can use its own cache or ask other DNS servers.",
 why:"People use names like google.com. Networks deliver IP packets to IP addresses. DNS connects those two worlds.",
 nodes:["client","router","internet"], packet:"dns",
 packetIntro:"A DNS query is a small message. A typical query asks for an A record (IPv4) or AAAA record (IPv6). This demo also performs a live hostname lookup from the lab server; the IP shown may differ from the DNS answer your own device gets.",
 visibility:"<strong>Privacy note:</strong> Traditional DNS is often unencrypted, so the resolver and potentially network observers can learn which domain is being looked up. DNS-over-HTTPS or DNS-over-TLS can encrypt this lookup.",
},
{
 title:"Your device prepares a local network frame",
 kind:"LOCAL NETWORK / LINK", icon:"⌁", caption:"The packet is wrapped for delivery to the next hop — usually your router.",
 text:"Your device knows the destination IP, but it must send the data to the next hop on the local network. Usually that is your Wi-Fi router. On IPv4, ARP can discover the router's local MAC address if it is not already cached. Wi-Fi then carries a link-layer frame to the access point/router.",
 why:"MAC addresses are used for delivery on the local link. IP addresses identify endpoints across networks. Your router is the first hop, not the final destination.",
 nodes:["client","router"], packet:"frame",
 packetIntro:"The link-layer frame has local delivery information. The exact Wi-Fi framing is more detailed than this simplified Ethernet-style view.",
 visibility:"<strong>Who can see it?</strong> The local access network can observe link-layer activity and metadata. With HTTPS, it cannot simply read the search words from the encrypted application data.",
},
{
 title:"Routers move packets between networks",
 kind:"IP ROUTING", icon:"◎", caption:"Routers forward the IP packet towards the destination network.",
 text:"Your router sends traffic to your internet provider. Routers examine the destination IP address and consult forwarding tables to choose the next hop. The packet can cross several independently operated networks before reaching the platform's network. The exact route can change.",
 why:"The internet is a network of networks. It is not one giant Wi-Fi network, and there is no single central cable or server that every request passes through.",
 nodes:["router","internet"], packet:"ip",
 packetIntro:"The IP header contains addressing and forwarding information. Each router forwards the packet; the link-layer frame is replaced for the next link.",
 visibility:"<strong>What routers generally see:</strong> source and destination IP addresses, protocol and packet sizes. They do not need to know your search phrase to forward the packet.",
},
{
 title:"A secure connection is established",
 kind:"TCP + TLS", icon:"⛨", caption:"The client and server establish transport, then negotiate encryption.",
 text:"For a typical HTTPS connection over TCP, the client first establishes a TCP connection. Then TLS handshake messages negotiate cryptographic settings and authenticate the server with a certificate. After this, application data is encrypted. Modern HTTP/3 uses QUIC over UDP instead, so not every HTTPS connection uses TCP.",
 why:"TLS protects the contents of the HTTP request and response while they travel across networks. It does not hide every piece of metadata, such as the destination IP.",
 nodes:["client","router","internet","edge"], packet:"tls",
 packetIntro:"The TLS handshake is not the search query. It establishes keys and authenticates the server. The exact handshake packets depend on TLS version, resumption and protocol.",
 visibility:"<strong>Encryption boundary:</strong> network intermediaries can still see some connection metadata, but the HTTP path, headers and search query are encrypted in transit when HTTPS is used.",
},
{
 title:"The browser sends the search request",
 kind:"HTTP / APPLICATION", icon:"⇧", caption:"The encrypted application data carries an HTTP request to the search service.",
 text:"Conceptually, the browser sends a GET request to a search URL containing your query. For example, the URL might contain q=how+do+airplanes+fly. With HTTPS, that URL path and query are inside encrypted TLS application data while in transit. The search platform decrypts it at its endpoint.",
 why:"IP gets data to the right machine. HTTP tells the application what resource or action is being requested. The search service can now understand the actual query.",
 nodes:["client","router","internet","edge"], packet:"http",
 packetIntro:"This is an illustrative HTTP request shape. The exact URL, headers, cookies and protocol vary by browser, account state, region and platform changes.",
 visibility:"<strong>Who can read the query?</strong> The browser and the search platform endpoint can. A normal Wi-Fi router or transit ISP cannot read the HTTPS query just by forwarding packets.",
},
{
 title:"The search platform processes your query",
 kind:"SEARCH INFRASTRUCTURE", icon:"⌘", caption:"The platform interprets the query and retrieves candidate documents.",
 text:"The request reaches platform infrastructure such as an edge server or load balancer, then internal services. A search system may interpret the words, identify useful terms, consult an index of previously discovered and processed pages, retrieve candidate results, and rank them. This is a simplified view: real search engines use many services and machine-learning systems.",
 why:"A search engine usually does not crawl the entire live web from scratch for every search. It searches an index built ahead of time, then selects and orders relevant candidates.",
 nodes:["edge","index"], packet:"server",
 packetIntro:"Inside the platform, the original network packet is no longer the useful abstraction. Services pass structured requests and data between internal components.",
 visibility:"<strong>Important:</strong> this describes common search-engine architecture, not Google's proprietary internal implementation or exact ranking pipeline.",
},
{
 title:"The server creates a response",
 kind:"HTTP RESPONSE", icon:"⇩", caption:"The platform sends a response containing result information.",
 text:"The search service returns a response to the browser. It may include HTML, structured data, scripts, styles and references to other resources. The response is sent back over the established secure connection, broken into network packets as needed.",
 why:"A response is not necessarily one giant packet. Large content is split into manageable pieces by the transport and network layers and reassembled at the receiving end.",
 nodes:["index","edge","internet"], packet:"response",
 packetIntro:"The response contains result-page data. This is a simplified example, not a real capture of Google's response body.",
 visibility:"<strong>On the return trip:</strong> HTTPS encrypts the response in transit too. The browser decrypts it after receiving it.",
},
{
 title:"Your browser receives and renders the page",
 kind:"CLIENT / RENDERING", icon:"▤", caption:"The browser decrypts, interprets and displays the results.",
 text:"Your browser receives the response, uses TLS to decrypt it, processes HTML and other resources, builds the page structure, applies styles, runs scripts and displays the search results. It may make additional requests for images, fonts, scripts and other resources.",
 why:"A page you see is often assembled from many resources and requests — not just one response. Modern websites can involve many services and content-delivery networks.",
 nodes:["client"], packet:"render",
 visibility:"<strong>End of this request:</strong> the browser can now show the results. Clicking a result or loading an image may trigger additional network journeys." 
}
];

const youtubeSteps = googleSteps.map((s,i)=>({...s}));
youtubeSteps[0] = {...googleSteps[0], text:"You type a video search and press Enter. The browser prepares a request to YouTube's web application. Your search phrase becomes part of the application request, protected by HTTPS while travelling across the network."};
youtubeSteps[1] = {...googleSteps[1], text:"Your device resolves www.youtube.com to an IP address if it does not already have a cached answer. DNS maps the human-readable hostname to network addresses. Large platforms may use geographically distributed infrastructure, so answers can vary."};
youtubeSteps[6] = {...googleSteps[6], title:"YouTube processes the search", text:"The request reaches YouTube's infrastructure. The service interprets the query and retrieves candidate videos and channels using its search systems. It may consider relevance and other signals. This is a simplified conceptual view, not YouTube's private ranking implementation.", why:"A video search is not the same as downloading a video. First, the platform returns a page of candidate results. Video playback creates further requests for media segments."};
youtubeSteps[7] = {...googleSteps[7], title:"YouTube returns video results", text:"The response contains information used to display video cards: titles, channel details, thumbnails and links. The browser may then request thumbnails and other resources separately. Actual video playback later uses additional media delivery infrastructure."};
youtubeSteps[8] = {...googleSteps[8], title:"Your browser displays the results", text:"The browser renders the results page. If you click a video, a new set of requests begins. Video content is commonly delivered in chunks through media servers or CDNs, rather than as one huge file from the search response."};

function currentSteps(){return engine==="google"?googleSteps:youtubeSteps}
function safe(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

function packetData(kind){
 const q = query.trim() || "your search";
 const host = engine==="google"?"www.google.com":"www.youtube.com";
 const ip = resolved?.ips?.[0] || "platform IP (resolved by DNS)";
 const common = {
  url:[
   ["BROWSER ACTION","User input",`Search text: ${q}`],
   ["DESTINATION","Hostname",host],
   ["REQUEST TARGET","Conceptual URL",`https://${host}/search?q=${encodeURIComponent(q).replace(/%20/g,"+")}`]
  ],
  dns:[
   ["DNS QUESTION","Name",host],
   ["RECORD TYPE","A / AAAA","Find IPv4 / IPv6 address"],
   ["DNS ANSWER","Resolved address",ip]
  ],
  frame:[
   ["LINK DESTINATION","Destination MAC","Router / next-hop MAC"],
   ["LINK SOURCE","Source MAC","Your device's Wi-Fi interface"],
   ["PAYLOAD","Carries", "An IP packet (encrypted app data later)"]
  ],
  ip:[
   ["SOURCE IP","Private address","Example: 192.168.1.24 (your device)"],
   ["DESTINATION IP","Public address",ip],
   ["PROTOCOL","Transport","TCP (common HTTPS) or UDP/QUIC (HTTP/3)"],
   ["TTL / HOP LIMIT","Forwarding","Decreased by routers"]
  ],
  tls:[
   ["CLIENT HELLO","Negotiation","Supported TLS versions and cipher suites"],
   ["SERVER CERTIFICATE","Identity","Certificate helps authenticate the hostname"],
   ["SESSION KEYS","Encryption","Keys established for protected application data"]
  ],
  http:[
   ["METHOD","GET","Request a search results resource"],
   ["HOST","Host header",host],
   ["PATH + QUERY","Illustrative",`/search?q=${q}`],
   ["HEADERS","Examples","Accept, User-Agent, Cookie (may be present)"],
   ["BODY","Usually", "GET search text is commonly in URL query; HTTPS encrypts it in transit"]
  ],
  server:[
   ["INPUT","Decrypted query",q],
   ["LOOKUP","Search index","Retrieve candidate pages / videos"],
   ["OUTPUT","Candidate results","Ranked result data for the response"]
  ],
  response:[
   ["STATUS","HTTP response","200 OK (illustrative)"],
   ["CONTENT TYPE","Example","text/html or structured response data"],
   ["CONTENT","Result page","Titles, links, snippets, thumbnails / metadata"],
   ["SECURITY","In transit","Protected by TLS"]
  ],
  render:[
   ["TLS","Decrypt","Browser decrypts received data"],
   ["HTML","Parse","Build page structure"],
   ["CSS + JS","Apply / execute","Style and interactive behaviour"],
   ["RESULT","Display","Search results appear on screen"]
  ]
 };
 return common[kind] || [];
}

const layerDescriptions = {
 "url":["APPLICATION DATA","HTTP REQUEST","TRANSPORT","NETWORK / LINK"]
};

function renderPacket(s){
 const data=packetData(s.packet);
 $("packetType").textContent=s.packet==="dns"?"DNS MESSAGE":s.packet==="ip"?"IP PACKET":s.packet==="frame"?"LINK FRAME":s.packet==="tls"?"TLS HANDSHAKE":s.packet==="http"?"HTTP REQUEST":s.packet==="response"?"HTTP RESPONSE":s.packet==="server"?"INTERNAL SEARCH DATA":"JOURNEY DATA";
 $("packetIntro").textContent=s.packetIntro || "This stage is mainly processing at the destination or browser rather than a new packet being sent.";
 if(!data.length){
  $("layers").innerHTML=`<div class="layer"><small>PROCESSING</small><b>${safe(s.title)}</b><code>${safe(s.text)}</code></div>`;
  $("visibility").innerHTML=s.visibility||"";
  return;
 }
 const labels = s.packet==="dns"?["DNS MESSAGE","QUESTION","RECORD","ANSWER"]:
 s.packet==="frame"?["LINK FRAME","DESTINATION","SOURCE","PAYLOAD"]:
 s.packet==="ip"?["IP HEADER","SOURCE","DESTINATION","FORWARDING"]:
 s.packet==="tls"?["TLS HANDSHAKE","CLIENT HELLO","CERTIFICATE","SESSION"]:
 s.packet==="http"?["HTTP REQUEST","METHOD","TARGET","HEADERS / DATA"]:
 s.packet==="response"?["HTTP RESPONSE","STATUS","CONTENT TYPE","CONTENT"]:
 s.packet==="server"?["SERVER INPUT","QUERY","INDEX","RESULTS"]:
 s.packet==="render"?["BROWSER","DECRYPT","PARSER","DISPLAY"]:
 ["BROWSER","INPUT","DESTINATION","REQUEST"];
 $("layers").innerHTML=data.map((d,i)=>`<div class="layer"><small>${labels[i]||"FIELD"}</small><b>${safe(d[1])}</b><code>${safe(d[2])}</code></div>`).join("");
 $("visibility").innerHTML=s.visibility||"";
}

function render(){
 const s=currentSteps()[step];
 $("stepTitle").textContent=s.title;
 $("stepNo").textContent=String(step+1).padStart(2,"0");
 $("stepTotal").textContent=String(currentSteps().length).padStart(2,"0");
 $("progressBar").style.width=((step+1)/currentSteps().length*100)+"%";
 $("kind").textContent=s.kind;
 $("explainIcon").textContent=s.icon;
 $("explainTitle").textContent=s.title;
 $("explainText").textContent=s.text;
 $("whyText").textContent=s.why;
 $("mapCaption").textContent=s.caption;
 $("mapStatus").textContent=`STEP ${step+1} / ${currentSteps().length}`;
 $("back").disabled=step===0;
 $("next").textContent=step===currentSteps().length-1?"FINISH JOURNEY ✓":"NEXT STEP →";
 $("finish").classList.toggle("hidden",step!==currentSteps().length-1);
 const ids={client:"nClient",router:"nRouter",internet:"nInternet",edge:"nEdge",index:"nIndex"};
 Object.values(ids).forEach(id=>$(id).classList.remove("lit","response"));
 s.nodes.forEach(n=>$(ids[n]).classList.add("lit"));
 if(s.packet==="response"||s.packet==="render") ["nIndex","nEdge","nInternet","nRouter","nClient"].forEach(id=>$(id).classList.add("response"));
 const p=$("packet");
 const pos = s.packet==="dns"?[32,40]:s.packet==="frame"?[32,53]:s.packet==="ip"?[51,44]:s.packet==="tls"?[70,39]:s.packet==="http"?[70,55]:s.packet==="server"?[88,42]:s.packet==="response"?[50,67]:s.packet==="render"?[13,40]:[13,44];
 p.style.left=pos[0]+"%";p.style.top=pos[1]+"%";p.style.opacity=1;
 p.style.color=(s.packet==="response"||s.packet==="render")?"var(--pink)":s.packet==="dns"?"var(--yellow)":"var(--cyan)";
 renderPacket(s);
}

async function start(){
 query=$("query").value.trim();
 if(!query){$("query").focus();return}
 $("workspace").classList.remove("hidden");$("introCards").classList.add("hidden");
 $("start").disabled=true;$("start").textContent="RESOLVING…";
 step=0;resolved=null;
 try{
  const res=await fetch("/api/resolve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({engine})});
  resolved=await res.json();
 }catch(e){resolved={ips:[],lookup:"failed"}}
 $("start").disabled=false;$("start").innerHTML='START JOURNEY <span>↗</span>';
 render();
 $("workspace").scrollIntoView({behavior:"smooth",block:"start"});
}
$("start").addEventListener("click",start);
$("query").addEventListener("keydown",e=>{if(e.key==="Enter")start()});
document.querySelectorAll(".engine").forEach(btn=>btn.addEventListener("click",()=>{
 document.querySelectorAll(".engine").forEach(x=>x.classList.remove("active"));
 btn.classList.add("active");engine=btn.dataset.engine;
 $("query").value=engine==="google"?"how do airplanes fly":"how to build a pc";
}));
$("next").addEventListener("click",()=>{
 if(step<currentSteps().length-1){step++;render()}
 else {$("finish").classList.remove("hidden")}
});
$("back").addEventListener("click",()=>{if(step>0){step--;render()}});
$("restart").addEventListener("click",()=>{step=0;render();$("workspace").scrollIntoView({behavior:"smooth"})});
