import { useForm } from "react-hook-form";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { loginSchema } from "../../validations/auth";
import bgRegistro from "../../assets/bg-registro.jpg";
import Logo from "../../assets/logo.svg";

export default function Login() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: { nombre_usuario: "", password: "" },
  });
  const { login, loading } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (values) => {
    try {
      await loginSchema.validate(values, { abortEarly: false });
    } catch (err) {
      err.inner.forEach((item) => {
        setError(item.path, { type: "validate", message: item.message });
      });
      return;
    }

    try {
      await login(values);
      navigate("/home", { replace: true });
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-row items-center justify-center relative overflow-hidden p-0">
      <div
        className="fixed inset-0 w-full h-full bg-cover bg-center bg-no-repeat -z-10"
        style={{ backgroundImage: `url(${bgRegistro})` }}
      ></div>

      <div className="w-6/12 min-h-screen relative z-10 bg-white flex items-center justify-center shadow-lg">
        <div className="p-8 w-full max-w-md">
          <div className="flex justify-center items-center mb-8">
            <img src={Logo} alt="Logo" width={200} />
          </div>
          <h2 className="font-bold text-4xl text-center mb-6 text-primary">
            Iniciar Sesión
          </h2>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
            <div>
              <label
                htmlFor="nombre_usuario"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Nombre de usuario
              </label>
              <input
                id="nombre_usuario"
                type="text"
                data-testid="input-nombre-usuario"
                {...register("nombre_usuario")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent hover:border-secondary transition-colors"
              />
              {errors.nombre_usuario && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.nombre_usuario.message}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                data-testid="input-password"
                {...register("password")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent hover:border-secondary transition-colors"
              />
              {errors.password && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              data-testid="button-login"
              className="w-full text-white mt-4 py-3 text-lg font-semibold bg-secondary rounded-lg hover:bg-primary hover:shadow-lg hover:-translate-y-0.5 disabled:bg-gray-500 disabled:text-gray-400 disabled:cursor-not-allowed transition-all duration-300"
            >
              {loading ? "Ingresando..." : "Entrar"}
            </button>
            <p className="text-center mt-4 text-gray-600 text-sm">
              ¿No tienes cuenta?{" "}
              <Link
                to="/registro"
                data-testid="link-registro"
                className="text-primary font-semibold no-underline hover:text-secondary hover:underline"
              >
                Regístrate
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
