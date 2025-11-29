from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse, HttpResponseBadRequest
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_exempt  # only used in fallback example
from .models import Profile

def home_view(request):
    # Home should be publicly accessible
    return render(request, "home.html")


def login_view(request):
    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")
        user = authenticate(request, username=username, password=password)

        if user:
            login(request, user)
            return redirect('dashboard')
        else:
            messages.error(request, "Invalid username or password.")
    return render(request, "login.html")


def signup_view(request):
    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        email = request.POST.get("email", "").strip()
        password = request.POST.get("password", "")
        password2 = request.POST.get("password2", "")

        # Basic validation
        if not username or not email or not password:
            messages.error(request, "Please fill in all required fields.")
            return render(request, "signup.html")

        if password != password2:
            messages.error(request, "Passwords do not match.")
            return render(request, "signup.html")

        if len(password) < 6:
            messages.error(request, "Password must be at least 6 characters.")
            return render(request, "signup.html")

        if User.objects.filter(username=username).exists():
            messages.error(request, "Username already exists.")
            return render(request, "signup.html")

        if User.objects.filter(email=email).exists():
            messages.error(request, "Email already registered.")
            return render(request, "signup.html")

        user = User.objects.create_user(username=username, email=email, password=password)
        login(request, user)
        return redirect('dashboard')

    return render(request, "signup.html")


@login_required(login_url='login')
def dashboard_view(request):
    return render(request, "dashboard.html")


@login_required(login_url='login')
def profile_view(request):
    # send profile data to template
    profile = get_object_or_404(Profile, user=request.user)
    return render(request, "profile.html", {"profile": profile})


@login_required
def edit_profile(request):
    user = request.user
    profile, _ = Profile.objects.get_or_create(user=user)

    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        email = request.POST.get("email", "").strip()

        # Update user info
        if username:
            user.username = username
        if email:
            user.email = email
        user.save()

        # Update photo if uploaded
        if 'photo' in request.FILES:
            profile.photo = request.FILES['photo']
            profile.save()
        else:
            profile.save()

        messages.success(request, "Profile updated successfully!")
        # Post/Redirect/Get to avoid resubmission
        return redirect('edit-profile')

    return render(request, "profile_edit.html", {"profile": profile})


@login_required(login_url='login')
def chatbot_view(request):
    # Render the chat UI (index.html) — ensure template path matches your templates dir
    return render(request, "index.html")


@login_required(login_url='login')
@require_POST
def chatbot_api(request):
    """
    Simple chatbot API endpoint.
    Expects JSON: {"message": "hi"}
    Responds JSON: {"reply": "..."}
    You can extend this to call OpenAI or another model.
    """
    try:
        import json
        data = json.loads(request.body.decode('utf-8'))
        message = data.get("message", "").strip()
    except Exception:
        return HttpResponseBadRequest("Invalid JSON")

    if not message:
        return JsonResponse({"error": "Empty message"}, status=400)

    # Simple rule-based response (you can replace with real model call)
    lower = message.lower()
    if "hello" in lower or "hi" in lower:
        reply = "Hey there! 👋"
    elif "how are you" in lower:
        reply = "I’m doing great, thanks for asking! 😄"
    elif "bye" in lower:
        reply = "Goodbye! Take care."
    else:
        reply = "I'm a simple chatbot. I'll get smarter once my backend is connected to a model."

    return JsonResponse({"reply": reply})


def logout_view(request):
    logout(request)
    return redirect('login')
