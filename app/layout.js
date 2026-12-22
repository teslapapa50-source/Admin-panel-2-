import "./angoor.css";

export const metadata={title:"Angoor Panel",description:"Angoor session overview"};
export default function RootLayout({children}){
  return <html lang="en" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html:'try{if(localStorage.getItem("angoor-look")==="light")document.documentElement.dataset.theme="light"}catch{}'}}/></head>
    <body>{children}</body>
  </html>
}
