import {render,screen} from "@testing-library/react";
import {describe,it,expect} from "vitest";
import NotFound,{metadata} from "@/app/not-found";
describe("404 de Viagelato",()=>{
 it("muestra navegación segura y no indexa la página",()=>{
  render(<NotFound/>);
  expect(screen.getByRole("heading",{name:"No encontramos esta página"})).toBeInTheDocument();
  expect(screen.getByRole("link",{name:"Volver al inicio"})).toHaveAttribute("href","/");
  expect(screen.getByRole("link",{name:"Ver catálogo"})).toHaveAttribute("href","/catalogo");
  expect(metadata.robots).toEqual({index:false,follow:false});
 });
});
