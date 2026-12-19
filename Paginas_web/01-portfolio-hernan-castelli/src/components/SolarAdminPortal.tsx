const planets=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'];
/** A small orbital model made with CSS surfaces; zero extra WebGL contexts. */
export default function SolarAdminPortal(){
 return <div className="solar-portal-wrap"><a href="/admin" className="solar-portal" aria-label="Sistema solar: iniciar sesión como administrador" title="Iniciar sesión como administrador"><span className="solar-stars" aria-hidden="true"/><span className="solar-model" aria-hidden="true"><span className="solar-sun"><i/><i/><i/></span>{planets.map((planet,i)=><span key={planet} className={`solar-orbit solar-orbit-${i+1}`}><span className={`solar-planet ${planet}`}>{planet==='earth'&&<i className="solar-moon"/>}{planet==='saturn'&&<i className="saturn-rings"/>}</span></span>)}</span><span className="solar-caption">PORTAL / ADMIN</span></a><span className="solar-portal-hint">Tu universo de proyectos</span></div>;
}
