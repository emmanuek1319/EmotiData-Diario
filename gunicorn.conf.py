# Gunicorn lee este archivo solo si está en la raíz del proyecto (donde Render ejecuta "gunicorn diario:app").
worker_class = "gthread"
workers = 1      # el plan gratuito tiene poca CPU y 512 MB: un solo proceso...
threads = 8      # ...con varios hilos: mientras unas peticiones esperan a Atlas, otras avanzan
timeout = 60
keepalive = 5
